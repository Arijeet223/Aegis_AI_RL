"""Ollama qwen2.5:7b RAG subject tutor service with source citations."""

from __future__ import annotations

import json
from typing import Any, AsyncIterator

import httpx

from .config import (
    OLLAMA_BASE_URL,
    OLLAMA_CHAT_MODEL,
    OLLAMA_TIMEOUT_SEC,
    STARTER_NOTES_DIR,
)
from .db_manager import DatabaseManager
from .rag_store import SubjectRagStore
from .starter_notes import STARTER_NOTES


class TutorService:
    """Delivers grounded subject tutoring answers using FAISS retrieval and qwen2.5:7b."""

    def __init__(self, db: DatabaseManager, rag_store: SubjectRagStore) -> None:
        self.db = db
        self.rag_store = rag_store

    async def ensure_subject_seeded(self, subject_id: str, subject_code: str) -> None:
        """Index starter faculty note if no Verified Faculty Note is indexed yet."""
        existing = self.db.fetch_one(
            "SELECT doc_id FROM study_materials WHERE subject_id = ? "
            "AND uploader_role = 'teacher' LIMIT 1",
            (subject_id,),
        )
        if existing and self.rag_store.has_index(subject_code):
            return
        note_path = STARTER_NOTES_DIR / f"{subject_id}_faculty_notes.txt"
        title = STARTER_NOTES.get(subject_id, (f"{subject_code} Faculty Notes", ""))[0]
        if note_path.exists() and not existing:
            await self.rag_store.ingest_file(
                subject_id=subject_id,
                subject_code=subject_code,
                uploader_id="T001",
                uploader_role="teacher",
                title=title,
                file_path=note_path,
            )

    async def retrieve_with_fallback(
        self, subject_id: str, subject_code: str, query: str
    ) -> tuple[list[dict[str, Any]], bool]:
        """Fetch top-4 FAISS chunks, falling back to disk starter notes if FAISS is empty."""
        try:
            await self.ensure_subject_seeded(subject_id, subject_code)
            chunks = await self.rag_store.retrieve(subject_code, query, top_k=4)
            return chunks, self.rag_store.last_embed_used_ollama
        except Exception:
            title, text = STARTER_NOTES.get(subject_id, ("Faculty Notes", ""))
            chunks = (
                [{"title": title, "role_tag": "Verified Faculty Note", "text": text[:1200]}]
                if text
                else []
            )
            return chunks, False

    @staticmethod
    def build_context(chunks: list[dict[str, Any]]) -> tuple[str, list[dict[str, str]]]:
        """Format retrieved chunks and deduplicate inline citation metadata."""
        lines: list[str] = []
        citations: list[dict[str, str]] = []
        seen: set[str] = set()
        for idx, ch in enumerate(chunks, 1):
            tag = ch.get("role_tag", "Note")
            title = ch.get("title", "Course Note")
            lines.append(f"[{idx}] {title} ({tag}):\n{ch.get('text', '')}")
            key = f"{title}|{tag}"
            if key not in seen:
                seen.add(key)
                citations.append({"title": title, "role_tag": tag})
        return "\n\n".join(lines), citations

    async def chat(
        self, subject_id: str, subject_code: str, subject_name: str, question: str
    ) -> dict[str, Any]:
        """Answer a student question grounded in top-4 retrieved FAISS chunks."""
        chunks, ollama_ok = await self.retrieve_with_fallback(subject_id, subject_code, question)
        context_block, citations = self.build_context(chunks)
        system_msg = (
            f"You are AegisLearn AI Tutor for {subject_code} ({subject_name}). "
            "Answer concisely using ONLY the provided course context and cite inline like "
            "[Source: Title (Verified Faculty Note)]."
        )
        user_msg = f"Context:\n{context_block}\n\nStudent Question: {question}"

        if ollama_ok:
            try:
                async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT_SEC) as client:
                    resp = await client.post(
                        f"{OLLAMA_BASE_URL}/api/chat",
                        json={
                            "model": OLLAMA_CHAT_MODEL,
                            "messages": [
                                {"role": "system", "content": system_msg},
                                {"role": "user", "content": user_msg},
                            ],
                            "stream": False,
                        },
                    )
                    resp.raise_for_status()
                    return {
                        "answer": resp.json()["message"]["content"].strip(),
                        "citations": citations,
                        "chunks_used": len(chunks),
                        "ollama_online": True,
                    }
            except Exception:
                pass

        excerpt = chunks[0]["text"][:650] if chunks else "No indexed notes found."
        return {
            "answer": (
                f"Ollama ({OLLAMA_CHAT_MODEL}) is offline at {OLLAMA_BASE_URL}. "
                f"Run `ollama serve` for live synthesis.\n\n**Reference Excerpt ({subject_code}):**\n{excerpt}"
            ),
            "citations": citations,
            "chunks_used": len(chunks),
            "ollama_online": False,
        }

    async def stream_chat(
        self, subject_id: str, subject_code: str, subject_name: str, question: str
    ) -> AsyncIterator[str]:
        """Stream NDJSON token events from Ollama qwen2.5:7b with citations."""
        chunks, ollama_ok = await self.retrieve_with_fallback(subject_id, subject_code, question)
        context_block, citations = self.build_context(chunks)
        yield json.dumps({"type": "citations", "citations": citations}) + "\n"
        if not ollama_ok:
            res = await self.chat(subject_id, subject_code, subject_name, question)
            yield json.dumps({"type": "token", "token": res["answer"]}) + "\n"
            yield json.dumps({"type": "done", "ollama_online": False}) + "\n"
            return

        payload = {
            "model": OLLAMA_CHAT_MODEL,
            "messages": [
                {
                    "role": "system",
                    "content": f"You are AegisLearn AI Tutor for {subject_code} ({subject_name}). Cite sources inline.",
                },
                {"role": "user", "content": f"Context:\n{context_block}\n\nQuestion: {question}"},
            ],
            "stream": True,
        }
        try:
            async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT_SEC) as client:
                async with client.stream("POST", f"{OLLAMA_BASE_URL}/api/chat", json=payload) as r:
                    r.raise_for_status()
                    async for line in r.aiter_lines():
                        if not line:
                            continue
                        obj = json.loads(line)
                        token = obj.get("message", {}).get("content", "")
                        if token:
                            yield json.dumps({"type": "token", "token": token}) + "\n"
                        if obj.get("done"):
                            break
            yield json.dumps({"type": "done", "ollama_online": True}) + "\n"
        except Exception as exc:
            yield json.dumps({"type": "token", "token": f"\n[Stream error: {exc}]"}) + "\n"
            yield json.dumps({"type": "done", "ollama_online": False}) + "\n"
