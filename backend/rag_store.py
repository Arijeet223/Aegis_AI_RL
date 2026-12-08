"""Subject-scoped FAISS vector store using Ollama nomic-embed-text embeddings."""

from __future__ import annotations

import hashlib
import json
import re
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
        self.last_embed_used_ollama = False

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

    @staticmethod
    def _local_embed(texts: list[str], dim: int = 768) -> np.ndarray:
        """Deterministic L2-normalized local hashing embeddings when Ollama is offline."""
        mat = np.zeros((len(texts), dim), dtype=np.float32)
        for row_idx, text in enumerate(texts):
            tokens = re.findall(r"[a-z0-9]+", text.lower())
            features = list(tokens)
            for tok in tokens:
                if len(tok) >= 3:
                    features.extend(tok[i : i + 3] for i in range(len(tok) - 2))
            if not features:
                features = ["empty"]
            for feat in features:
                digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
                h = int.from_bytes(digest, "little")
                col = h % dim
                sign = 1.0 if ((h >> 63) & 1) == 0 else -1.0
                mat[row_idx, col] += sign
            norm = float(np.linalg.norm(mat[row_idx]))
            if norm > 0:
                mat[row_idx] /= norm
        return mat

    async def _embed_with_source(
        self, texts: list[str], dim: int = 768
    ) -> tuple[np.ndarray, bool]:
        """Fetch embeddings from Ollama nomic-embed-text, falling back to local hashing."""
        vectors: list[list[float]] = []
        try:
            async with httpx.AsyncClient(timeout=min(OLLAMA_TIMEOUT_SEC, 5.0)) as client:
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
        except Exception:
            vectors = []

        if vectors:
            arr = np.array(vectors, dtype=np.float32)
            if arr.ndim == 2 and arr.shape[0] == len(texts) and arr.shape[1] == dim:
                self.last_embed_used_ollama = True
                return arr, True

        self.last_embed_used_ollama = False
        return self._local_embed(texts, dim=dim), False

    async def embed_texts(self, texts: list[str], dim: int = 768) -> np.ndarray:
        """Fetch dense float32 embeddings from Ollama or deterministic local fallback."""
        arr, _ = await self._embed_with_source(texts, dim=dim)
        return arr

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

        idx_path, meta_path = self._paths(subject_code)
        if idx_path.exists() and meta_path.exists():
            index = faiss.read_index(str(idx_path))
            metadata = json.loads(meta_path.read_text(encoding="utf-8"))
            target_dim = index.d
        else:
            target_dim = 768
            index = faiss.IndexFlatL2(target_dim)
            metadata = []

        vectors, _ = await self._embed_with_source(chunks, dim=target_dim)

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

        q_vec, used_ollama = await self._embed_with_source([query], dim=index.d)
        search_k = min(index.ntotal, max(top_k * 3, 8) if used_ollama else index.ntotal)
        distances, indices = index.search(q_vec, search_k)

        query_terms = set(re.findall(r"[a-z0-9]+", query.lower()))
        scored: list[tuple[float, dict[str, Any]]] = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < 0 or idx >= len(metadata):
                continue
            item = dict(metadata[idx])
            boost = 0.80 if item.get("uploader_role") == "teacher" else 1.0
            score = float(dist) * boost
            if not used_ollama and query_terms:
                doc_terms = set(re.findall(r"[a-z0-9]+", str(item.get("text", "")).lower()))
                overlap = len(query_terms & doc_terms) / max(len(query_terms), 1)
                score -= overlap * 2.0
            item["distance"] = round(float(dist), 4)
            scored.append((score, item))

        scored.sort(key=lambda pair: pair[0])
        return [pair[1] for pair in scored[:top_k]]
