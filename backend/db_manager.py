"""SQLite database manager with WAL mode and thread-safe query helpers."""

from __future__ import annotations

import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator, Sequence

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT CHECK(role IN ('student', 'teacher')) NOT NULL,
    password_hash TEXT NOT NULL,
    roll_no TEXT,
    semester INTEGER
);
CREATE TABLE IF NOT EXISTS subjects (
    subject_id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    teacher_id TEXT REFERENCES users(user_id)
);
CREATE TABLE IF NOT EXISTS marking_components (
    component_id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES subjects(subject_id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    weight_pct REAL NOT NULL,
    max_marks REAL NOT NULL DEFAULT 100
);
CREATE TABLE IF NOT EXISTS component_scores (
    score_id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES users(user_id),
    subject_id TEXT NOT NULL REFERENCES subjects(subject_id) ON DELETE CASCADE,
    component_id TEXT NOT NULL REFERENCES marking_components(component_id) ON DELETE CASCADE,
    marks_obtained REAL NOT NULL,
    recorded_at DATE NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, subject_id, component_id)
);
CREATE TABLE IF NOT EXISTS academic_records (
    record_id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT REFERENCES users(user_id),
    subject_id TEXT REFERENCES subjects(subject_id),
    recorded_at DATE NOT NULL,
    marks_obtained REAL NOT NULL,
    attendance_pct REAL NOT NULL,
    weekly_study_hours REAL NOT NULL,
    quiz_avg REAL NOT NULL,
    assignment_completion REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS ocr_staging (
    staging_id TEXT PRIMARY KEY,
    student_id TEXT REFERENCES users(user_id),
    extracted_json TEXT NOT NULL,
    confidence_score REAL,
    status TEXT CHECK(status IN ('pending', 'confirmed', 'rejected')) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS study_materials (
    doc_id TEXT PRIMARY KEY,
    subject_id TEXT REFERENCES subjects(subject_id),
    uploader_id TEXT REFERENCES users(user_id),
    uploader_role TEXT CHECK(uploader_role IN ('student', 'teacher')),
    title TEXT NOT NULL,
    file_path TEXT NOT NULL,
    chunk_count INTEGER,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS rl_interventions (
    intervention_id TEXT PRIMARY KEY,
    student_id TEXT REFERENCES users(user_id),
    subject_id TEXT REFERENCES subjects(subject_id),
    state_vector TEXT NOT NULL,
    action_taken INTEGER NOT NULL,
    q_values_json TEXT NOT NULL,
    discount_factor REAL DEFAULT 0.9,
    baseline_score REAL NOT NULL,
    followup_score REAL,
    reward REAL,
    status TEXT CHECK(status IN ('active', 'evaluated')) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS inbox_messages (
    msg_id TEXT PRIMARY KEY,
    sender_id TEXT REFERENCES users(user_id),
    receiver_id TEXT REFERENCES users(user_id),
    subject_id TEXT REFERENCES subjects(subject_id),
    intervention_id TEXT REFERENCES rl_interventions(intervention_id),
    priority TEXT CHECK(priority IN ('normal', 'attention_required')) DEFAULT 'normal',
    topic_focus TEXT NOT NULL,
    message_body TEXT NOT NULL,
    is_read BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_records_lookup
    ON academic_records(student_id, subject_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_inbox_receiver
    ON inbox_messages(receiver_id, created_at DESC);
"""


class DatabaseManager:
    """Thread-safe SQLite manager with WAL mode and dictionary row access."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._local = threading.local()
        self._write_lock = threading.RLock()
        self._connections: list[sqlite3.Connection] = []

    def get_connection(self) -> sqlite3.Connection:
        """Return a per-thread SQLite connection configured with WAL mode."""
        conn = getattr(self._local, "conn", None)
        if conn is None:
            conn = sqlite3.connect(
                str(self.db_path),
                check_same_thread=False,
                timeout=15.0,
            )
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute("PRAGMA foreign_keys=ON;")
            conn.execute("PRAGMA busy_timeout=10000;")
            self._local.conn = conn
            self._connections.append(conn)
        return conn

    def close(self) -> None:
        """Close all tracked SQLite connections cleanly."""
        with self._write_lock:
            for conn in self._connections:
                try:
                    conn.close()
                except Exception:
                    pass
            self._connections.clear()
            self._local = threading.local()

    def init_schema(self) -> None:
        """Create all required tables and indexes if absent."""
        with self._write_lock:
            conn = self.get_connection()
            conn.executescript(SCHEMA_SQL)
            conn.commit()

    def fetch_all(self, sql: str, params: Sequence[Any] = ()) -> list[dict[str, Any]]:
        """Execute a SELECT query and return rows as plain dicts."""
        cur = self.get_connection().execute(sql, params)
        return [dict(row) for row in cur.fetchall()]

    def fetch_one(self, sql: str, params: Sequence[Any] = ()) -> dict[str, Any] | None:
        """Execute a SELECT query and return the first row as dict or None."""
        cur = self.get_connection().execute(sql, params)
        row = cur.fetchone()
        return dict(row) if row is not None else None

    def execute(self, sql: str, params: Sequence[Any] = ()) -> int:
        """Execute an INSERT/UPDATE/DELETE statement and commit."""
        with self._write_lock:
            conn = self.get_connection()
            cur = conn.execute(sql, params)
            conn.commit()
            return cur.lastrowid or cur.rowcount

    def executemany(self, sql: str, seq_params: Sequence[Sequence[Any]]) -> int:
        """Execute a batch INSERT/UPDATE statement inside a single transaction."""
        with self._write_lock:
            conn = self.get_connection()
            cur = conn.executemany(sql, seq_params)
            conn.commit()
            return cur.rowcount

    @contextmanager
    def transaction(self) -> Iterator[sqlite3.Connection]:
        """Yield a locked connection wrapped in an atomic commit/rollback block."""
        with self._write_lock:
            conn = self.get_connection()
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
