"""Central configuration, model settings, and domain constants for AegisLearn AI."""

from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "aegis_learn.db"
RL_POLICY_PATH = DATA_DIR / "rl_policy.json"
VECTOR_STORE_DIR = BASE_DIR / "vector_stores"
UPLOAD_DIR = BASE_DIR / "uploads"
STARTER_NOTES_DIR = DATA_DIR / "starter_notes"

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_CHAT_MODEL = os.getenv("OLLAMA_CHAT_MODEL", "qwen2.5:7b")
OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
OLLAMA_TIMEOUT_SEC = float(os.getenv("OLLAMA_TIMEOUT_SEC", "90"))

CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

DEFAULT_GAMMA = 0.9
DEFAULT_ALPHA = 0.15
DEFAULT_EPSILON = 0.1

RL_ACTIONS: dict[int, dict[str, object]] = {
    0: {
        "id": 0,
        "code": "STUDY_PLAN",
        "label": "7-Day Personalized Study Schedule",
        "short_label": "7-Day Study Plan",
        "cost": 1.5,
        "expected_lift": "+8% projected lift",
        "description": "Structured daily revision blocks focusing on missed concepts.",
    },
    1: {
        "id": 1,
        "code": "RAG_QUIZ",
        "label": "Adaptive 5-Question RAG Practice Quiz",
        "short_label": "Adaptive RAG Quiz",
        "cost": 2.0,
        "expected_lift": "+11% projected lift",
        "description": "Targeted 5-MCQ diagnostic quiz from verified faculty notes.",
    },
    2: {
        "id": 2,
        "code": "CURATED_NOTES",
        "label": "Curated Subject Notes & Concept Breakdown",
        "short_label": "Curated Notes",
        "cost": 1.8,
        "expected_lift": "+9% projected lift",
        "description": "High-yield faculty note summaries and step-by-step examples.",
    },
    3: {
        "id": 3,
        "code": "TEACHER_MENTORING",
        "label": "Escalate for 1-on-1 Teacher Mentoring",
        "short_label": "1-on-1 Mentoring",
        "cost": 4.5,
        "expected_lift": "+15% projected lift",
        "description": "Direct faculty office-hours intervention for critical recovery.",
    },
}

CORE_SUBJECTS: list[dict[str, str]] = [
    {"subject_id": "SUB_CS301", "code": "CS301", "name": "Database Management Systems", "teacher_id": "T001"},
    {"subject_id": "SUB_CS302", "code": "CS302", "name": "Operating Systems", "teacher_id": "T001"},
    {"subject_id": "SUB_CS303", "code": "CS303", "name": "Computer Networks", "teacher_id": "T001"},
    {"subject_id": "SUB_CS304", "code": "CS304", "name": "Design & Analysis of Algorithms", "teacher_id": "T002"},
    {"subject_id": "SUB_CS305", "code": "CS305", "name": "Artificial Intelligence & ML", "teacher_id": "T002"},
]


def ensure_directories() -> None:
    """Create runtime data, upload, and FAISS vector store directories."""
    for folder in (DATA_DIR, VECTOR_STORE_DIR, UPLOAD_DIR, STARTER_NOTES_DIR):
        folder.mkdir(parents=True, exist_ok=True)
