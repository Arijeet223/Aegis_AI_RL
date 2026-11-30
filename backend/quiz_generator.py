"""Adaptive 5-MCQ diagnostic quiz generator and academic record scorer."""

from __future__ import annotations

import json
from datetime import date
from typing import Any

import httpx

from .config import OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, OLLAMA_TIMEOUT_SEC
from .db_manager import DatabaseManager
from .tutor_service import TutorService


class QuizGenerator:
    """Generates RAG-grounded 5-question quizzes and logs scores into SQLite."""

    def __init__(self, db: DatabaseManager, tutor_service: TutorService) -> None:
        self.db = db
        self.tutor = tutor_service

    async def generate_quiz(
        self, subject_id: str, subject_code: str, subject_name: str, topic: str | None
    ) -> dict[str, Any]:
        """Generate a 5-MCQ diagnostic quiz from retrieved subject chunks."""
        focus = topic or f"core concepts and weak topics in {subject_name}"
        chunks, ollama_ok = await self.tutor.retrieve_with_fallback(
            subject_id, subject_code, focus
        )
        context_block, citations = self.tutor.build_context(chunks)
        prompt = (
            f"Create 5 multiple-choice questions for {subject_code} ({subject_name}) on: {focus}. "
            "Return strict JSON: {\"questions\": [{\"question\": str, \"options\": [str, str, str, str], "
            "\"correct_index\": int (0-3), \"explanation\": str, \"topic\": str}]}.\n\n"
            f"Context:\n{context_block}"
        )
        if ollama_ok:
            try:
                async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT_SEC) as client:
                    resp = await client.post(
                        f"{OLLAMA_BASE_URL}/api/chat",
                        json={
                            "model": OLLAMA_CHAT_MODEL,
                            "messages": [{"role": "user", "content": prompt}],
                            "format": "json",
                            "stream": False,
                        },
                    )
                    resp.raise_for_status()
                    qs = json.loads(resp.json()["message"]["content"]).get("questions", [])[:5]
                    if len(qs) >= 3:
                        return {"questions": qs, "citations": citations, "ollama_online": True}
            except Exception:
                pass

        return {
            "questions": self._fallback_quiz(subject_code, subject_name),
            "citations": citations,
            "ollama_online": False,
        }

    def submit_quiz(
        self, student_id: str, subject_id: str, answers: list[int], correct_indices: list[int]
    ) -> dict[str, Any]:
        """Score submitted quiz and persist updated quiz_avg into academic_records."""
        total = max(1, len(correct_indices))
        correct = sum(1 for a, c in zip(answers, correct_indices) if a == c)
        quiz_score = round((correct / total) * 100.0, 1)
        latest = self.db.fetch_one(
            "SELECT * FROM academic_records WHERE student_id = ? AND subject_id = ? "
            "ORDER BY recorded_at DESC, record_id DESC LIMIT 1",
            (student_id, subject_id),
        )
        old_avg = float(latest["quiz_avg"]) if latest else quiz_score
        new_avg = round(0.5 * old_avg + 0.5 * quiz_score, 1)
        today_str = date.today().isoformat()
        if latest and str(latest["recorded_at"]) == today_str:
            self.db.execute(
                "UPDATE academic_records SET quiz_avg = ?, weekly_study_hours = weekly_study_hours + 0.5 "
                "WHERE record_id = ?",
                (new_avg, latest["record_id"]),
            )
        else:
            self.db.execute(
                "INSERT INTO academic_records (student_id, subject_id, recorded_at, marks_obtained, "
                "attendance_pct, weekly_study_hours, quiz_avg, assignment_completion) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    student_id,
                    subject_id,
                    today_str,
                    float(latest["marks_obtained"]) if latest else 65.0,
                    float(latest["attendance_pct"]) if latest else 78.0,
                    round(float(latest["weekly_study_hours"]) + 0.5, 1) if latest else 6.0,
                    new_avg,
                    float(latest["assignment_completion"]) if latest else 80.0,
                ),
            )
        return {
            "correct": correct,
            "total": total,
            "quiz_score": quiz_score,
            "new_quiz_avg": new_avg,
        }

    @staticmethod
    def _fallback_quiz(code: str, name: str) -> list[dict[str, Any]]:
        topics = [
            "Core Invariants", "Complexity & Trade-offs",
            "Edge Cases", "Protocol/Algorithm Design", "Practical Application",
        ]
        return [
            {
                "question": f"[{code}] Question {idx + 1}: Which principle is essential for {t} in {name}?",
                "options": [
                    "Preserving structural invariants and verified constraints",
                    "Bypassing validation and consistency checks",
                    "Ignoring asymptotic and resource bounds",
                    "Using unindexed linear scans in all scenarios",
                ],
                "correct_index": 0,
                "explanation": "Verified faculty notes emphasize invariant preservation and correctness.",
                "topic": t,
            }
            for idx, t in enumerate(topics)
        ]
