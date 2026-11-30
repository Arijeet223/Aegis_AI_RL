"""Subject-scoped FAISS vector store using Ollama nomic-embed-text embeddings."""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any

import faiss
import httpx
import numpy as np
from pypdf import PdfReader

from .config import OLLAMA_BASE_URL, OLLAMA_EMBED_MODEL, OLLAMA_TIMEOUT_SEC
from .db_manager import DatabaseManager


class SubjectRagStore:
    """Manages per-subject FAISS IndexFlatL2 indexes and document ingestion."""

    def __init__(self, db: DatabaseManager, store_dir: Path, upload_dir: Path) -> None:
        self.db = db
        self.store_dir = Path(store_dir)
        self.upload_dir = Path(upload_dir)
        self.store_dir.mkdir(parents=True, exist_ok=True)
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def extract_text(file_path: Path) -> str:
        """Extract plain text from TXT, MD, or PDF study materials."""
        suffix = file_path.suffix.lower()
        if suffix == ".pdf":
            reader = PdfReader(str(file_path))
            return "\n".join(page.extract_text() or "" for page in reader.pages)
        return file_path.read_text(encoding="utf-8", errors="ignore")

    @staticmethod
    def chunk_text(text: str, chunk_words: int = 240, overlap: int = 40) -> list[str]:
        """Split text into overlapping word chunks sized for nomic-embed-text."""
        words = text.split()
        if not words:
            return []
        chunks: list[str] = []
        step = max(40, chunk_words - overlap)
        for start in range(0, len(words), step):
            segment = " ".join(words[start : start + chunk_words]).strip()
            if segment:
                chunks.append(segment)
            if start + chunk_words >= len(words):
                break
        return chunks

    async def embed_texts(self, texts: list[str]) -> np.ndarray:
        """Fetch dense float32 embeddings from local Ollama nomic-embed-text."""
        vectors: list[list[float]] = []
        async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT_SEC) as client:
            try:
                resp = await client.post(
                    f"{OLLAMA_BASE_URL}/api/embed",
                    json={"model": OLLAMA_EMBED_MODEL, "input": texts},
                )
                if resp.status_code == 200 and "embeddings" in resp.json():
                    vectors = resp.json()["embeddings"]
            except Exception:
                vectors = []

            if not vectors:
                for text in texts:
                    r = await client.post(
                        f"{OLLAMA_BASE_URL}/api/embeddings",
                        json={"model": OLLAMA_EMBED_MODEL, "prompt": text},
                    )
                    r.raise_for_status()
                    vectors.append(r.json()["embedding"])
        return np.array(vectors, dtype=np.float32)

    def _paths(self, subject_code: str) -> tuple[Path, Path]:
        safe_code = subject_code.upper().strip()
        return (
            self.store_dir / f"{safe_code}.index",
            self.store_dir / f"{safe_code}_meta.json",
        )

    def has_index(self, subject_code: str) -> bool:
        idx_path, meta_path = self._paths(subject_code)
        return idx_path.exists() and meta_path.exists()

    async def ingest_file(
        self,
        subject_id: str,
        subject_code: str,
        uploader_id: str,
        uploader_role: str,
        title: str,
        file_path: Path,
    ) -> dict[str, Any]:
        """Chunk, embed, persist to subject FAISS index, and record in SQLite."""
        raw_text = self.extract_text(file_path)
        chunks = self.chunk_text(raw_text)
        if not chunks:
            raise ValueError("Uploaded file contains no extractable text.")

        vectors = await self.embed_texts(chunks)
        idx_path, meta_path = self._paths(subject_code)
        if idx_path.exists() and meta_path.exists():
            index = faiss.read_index(str(idx_path))
            metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        else:
            index = faiss.IndexFlatL2(vectors.shape[1])
            metadata = []

        doc_id = f"DOC_{uuid.uuid4().hex[:10].upper()}"
        role_tag = "Verified Faculty Note" if uploader_role == "teacher" else "Peer Note"
        index.add(vectors)
        for chunk_idx, chunk_text in enumerate(chunks):
            metadata.append({
                "doc_id": doc_id,
                "title": title,
                "uploader_role": uploader_role,
                "role_tag": role_tag,
                "chunk_idx": chunk_idx,
                "text": chunk_text,
            })

        faiss.write_index(index, str(idx_path))
        meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        self.db.execute(
            "INSERT INTO study_materials (doc_id, subject_id, uploader_id, uploader_role, "
            "title, file_path, chunk_count) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (doc_id, subject_id, uploader_id, uploader_role, title, str(file_path), len(chunks)),
        )
        return {
            "doc_id": doc_id,
            "subject_code": subject_code,
            "title": title,
            "role_tag": role_tag,
            "chunk_count": len(chunks),
        }

    async def retrieve(
        self, subject_code: str, query: str, top_k: int = 4
    ) -> list[dict[str, Any]]:
        """Retrieve top-k chunks for subject_code, prioritizing Verified Faculty Notes."""
        idx_path, meta_path = self._paths(subject_code)
        if not idx_path.exists() or not meta_path.exists():
            return []

        index = faiss.read_index(str(idx_path))
        metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        if index.ntotal == 0 or not metadata:
            return []

        q_vec = await self.embed_texts([query])
        search_k = min(index.ntotal, max(top_k * 3, 8))
        distances, indices = index.search(q_vec, search_k)

        scored: list[tuple[float, dict[str, Any]]] = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < 0 or idx >= len(metadata):
                continue
            item = dict(metadata[idx])
            boost = 0.80 if item.get("uploader_role") == "teacher" else 1.0
            item["distance"] = round(float(dist), 4)
            scored.append((float(dist) * boost, item))

        scored.sort(key=lambda pair: pair[0])
        return [pair[1] for pair in scored[:top_k]]
