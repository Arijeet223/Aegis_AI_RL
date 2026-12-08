"""Deterministic demo database seeder: 60 students, 5 subjects, 8 weekly checkpoints."""

from __future__ import annotations

import hashlib
import random
from datetime import date, timedelta

from .config import CORE_SUBJECTS, STARTER_NOTES_DIR
from .db_manager import DatabaseManager
from .starter_notes import write_starter_notes

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Reyansh", "Sai", "Ishaan",
    "Ananya", "Diya", "Saanvi", "Aadhya", "Kavya", "Meera", "Riya", "Neha",
    "Rohan", "Kabir", "Karan", "Dev", "Pranav", "Siddharth", "Tanvi", "Pooja",
    "Nikhil", "Varun", "Shreya", "Aditi", "Manav", "Harsh",
]
LAST_NAMES = [
    "Sharma", "Verma", "Patel", "Gupta", "Mehta", "Joshi", "Rao", "Singh",
    "Nair", "Kapoor", "Agarwal", "Malhotra", "Choudhary", "Bansal", "Kulkarni",
]
ARCHETYPES = ("high_flyer", "gradual_decliner", "attendance_risk", "late_improver")
AARAV_SUBJECT_ARCHETYPES = {
    "SUB_CS301": "gradual_decliner",
    "SUB_CS302": "attendance_risk",
    "SUB_CS303": "late_improver",
    "SUB_CS304": "high_flyer",
    "SUB_CS305": "high_flyer",
}


def hash_password(raw: str) -> str:
    """Return salted SHA-256 hex digest for demo credential verification."""
    return hashlib.sha256(f"aegis_salt::{raw}".encode("utf-8")).hexdigest()


def _clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return round(max(lo, min(hi, value)), 1)


def _generate_trajectory(
    rng: random.Random, archetype: str, week_idx: int
) -> tuple[float, float, float, float, float]:
    """Return (marks, attendance, study_hours, quiz_avg, assignment_completion)."""
    t = week_idx / 7.0
    noise = rng.uniform(-3.0, 3.0)
    if archetype == "high_flyer":
        marks = 82.0 + 9.0 * t + noise
        att = 88.0 + 7.0 * t + rng.uniform(-2.0, 2.0)
        hrs = 11.5 + 2.5 * t + rng.uniform(-1.0, 1.0)
        quiz = 80.0 + 10.0 * t + noise
        assign = 90.0 + 6.0 * t + rng.uniform(-2.0, 2.0)
    elif archetype == "gradual_decliner":
        marks = 78.0 - 30.0 * t + noise
        att = 85.0 - 18.0 * t + rng.uniform(-2.5, 2.0)
        hrs = 9.5 - 5.5 * t + rng.uniform(-0.8, 0.8)
        quiz = 76.0 - 26.0 * t + noise
        assign = 84.0 - 24.0 * t + rng.uniform(-3.0, 2.0)
    elif archetype == "attendance_risk":
        marks = 67.0 - 6.0 * t + noise
        att = 77.0 - 13.0 * t + rng.uniform(-2.5, 2.0)
        hrs = 6.5 - 1.5 * t + rng.uniform(-0.8, 0.8)
        quiz = 66.0 - 6.0 * t + noise
        assign = 75.0 - 10.0 * t + rng.uniform(-3.0, 2.0)
    else:  # late_improver
        marks = 47.0 + 27.0 * (t ** 1.2) + noise
        att = 71.0 + 17.0 * t + rng.uniform(-2.0, 2.0)
        hrs = 5.5 + 6.0 * t + rng.uniform(-0.8, 0.8)
        quiz = 48.0 + 28.0 * (t ** 1.1) + noise
        assign = 62.0 + 26.0 * t + rng.uniform(-2.0, 2.0)
    return (
        _clamp(marks, 18.0, 99.0),
        _clamp(att, 38.0, 100.0),
        _clamp(hrs, 1.5, 22.0),
        _clamp(quiz, 20.0, 99.0),
        _clamp(assign, 30.0, 100.0),
    )


class DemoSeeder:
    """Seeds demo teachers, 60 students, 5 subjects, 8-week telemetry, and starter inbox."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db

    def ensure_default_marking_components(self) -> None:
        """Seed default marking components for any subject lacking them."""
        defaults = [
            ("Midterm", 30.0, 100.0),
            ("Endterm", 40.0, 100.0),
            ("Quizzes", 15.0, 100.0),
            ("Assignments", 15.0, 100.0),
        ]
        subjects = self.db.fetch_all("SELECT subject_id FROM subjects")
        existing = {
            row["subject_id"]
            for row in self.db.fetch_all("SELECT DISTINCT subject_id FROM marking_components")
        }
        to_insert: list[tuple[object, ...]] = []
        for sub in subjects:
            sub_id = sub["subject_id"]
            if sub_id in existing:
                continue
            for idx, (name, weight_pct, max_marks) in enumerate(defaults, start=1):
                to_insert.append((f"{sub_id}_COMP_{idx}", sub_id, name, weight_pct, max_marks))
        if to_insert:
            with self.db.transaction() as conn:
                conn.executemany(
                    "INSERT INTO marking_components (component_id, subject_id, name, weight_pct, max_marks) "
                    "VALUES (?, ?, ?, ?, ?)",
                    to_insert,
                )

    def seed_if_empty(self) -> bool:
        """Populate demo records only when the users table is empty."""
        write_starter_notes(STARTER_NOTES_DIR)
        row = self.db.fetch_one("SELECT COUNT(*) AS cnt FROM users")
        if row and row["cnt"] > 0:
            self.ensure_default_marking_components()
            return False

        pw = hash_password("aegis123")
        users: list[tuple[object, ...]] = [
            ("T001", "Prof. Rajesh Verma", "prof.verma@jklu.edu.in", "teacher", pw, None, None),
            ("T002", "Prof. Ananya Nair", "prof.nair@jklu.edu.in", "teacher", pw, None, None),
        ]
        rng = random.Random(42)
        used_names = {"Aarav Sharma"}
        student_profiles: list[tuple[str, str]] = [("S001", "gradual_decliner")]
        users.append((
            "S001", "Aarav Sharma", "aarav.sharma@jklu.edu.in",
            "student", pw, "2024CSE001", 5,
        ))

        for idx in range(2, 61):
            sid = f"S{idx:03d}"
            while True:
                full = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
                if full not in used_names:
                    used_names.add(full)
                    break
            email = f"{full.lower().replace(' ', '.')}.{idx}@jklu.edu.in"
            users.append((sid, full, email, "student", pw, f"2024CSE{idx:03d}", 5))
            student_profiles.append((sid, ARCHETYPES[(idx - 1) % 4]))

        subjects = [
            (s["subject_id"], s["code"], s["name"], s["teacher_id"])
            for s in CORE_SUBJECTS
        ]
        today = date.today()
        dates = [(today - timedelta(days=(7 - w) * 10)).isoformat() for w in range(8)]
        records: list[tuple[object, ...]] = []
        for sid, base_arch in student_profiles:
            for sub in CORE_SUBJECTS:
                sub_id = sub["subject_id"]
                arch = AARAV_SUBJECT_ARCHETYPES[sub_id] if sid == "S001" else base_arch
                offset = rng.uniform(-4.0, 4.0)
                for w, rec_date in enumerate(dates):
                    m, att, hrs, qz, asn = _generate_trajectory(rng, arch, w)
                    records.append((
                        sid, sub_id, rec_date,
                        _clamp(m + offset, 15.0, 99.0), att, hrs,
                        _clamp(qz + offset * 0.6, 15.0, 99.0), asn,
                    ))

        with self.db.transaction() as conn:
            conn.executemany(
                "INSERT INTO users (user_id, name, email, role, password_hash, roll_no, semester) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                users,
            )
            conn.executemany(
                "INSERT INTO subjects (subject_id, code, name, teacher_id) VALUES (?, ?, ?, ?)",
                subjects,
            )
            conn.executemany(
                "INSERT INTO academic_records (student_id, subject_id, recorded_at, marks_obtained, "
                "attendance_pct, weekly_study_hours, quiz_avg, assignment_completion) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                records,
            )
            conn.execute(
                "INSERT INTO inbox_messages (msg_id, sender_id, receiver_id, subject_id, "
                "priority, topic_focus, message_body, is_read) VALUES (?, ?, ?, ?, ?, ?, ?, 0)",
                (
                    "MSG_SEED_001", "T001", "S001", "SUB_CS301", "attention_required",
                    "DBMS Normalization (3NF/BCNF) & Indexing",
                    "Aarav, your CS301 trajectory dipped over the past 4 weeks. Complete the "
                    "5-question RAG quiz on Normalization and review the Faculty Note before Friday.",
                ),
            )
        self.ensure_default_marking_components()
        return True
