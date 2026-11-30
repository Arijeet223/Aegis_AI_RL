"""Teacher-to-student priority flagging and inbox management service."""

from __future__ import annotations

import json
import uuid
from typing import Any

from .config import RL_ACTIONS
from .db_manager import DatabaseManager
from .risk_engine import RiskPredictor
from .rl_engine import InterventionRLAgent


class InboxService:
    """Dispatches teacher attention alerts linked to RL interventions."""

    def __init__(
        self,
        db: DatabaseManager,
        risk_engine: RiskPredictor,
        rl_agent: InterventionRLAgent,
    ) -> None:
        self.db = db
        self.risk_engine = risk_engine
        self.rl_agent = rl_agent

    def flag_student(
        self,
        teacher_id: str,
        student_id: str,
        subject_id: str,
        topic_focus: str,
        message_body: str,
        priority: str,
        action_taken: int,
        discount_factor: float,
    ) -> dict[str, Any]:
        """Log an active RL intervention and send a priority inbox alert."""
        recs = self.db.fetch_all(
            "SELECT * FROM academic_records WHERE student_id = ? AND subject_id = ? "
            "ORDER BY recorded_at ASC, record_id ASC",
            (student_id, subject_id),
        )
        risk = self.risk_engine.predict(recs)
        state_vec = self.rl_agent.build_state_vector(risk["features"], risk["risk_prob"])
        rec = self.rl_agent.recommend(state_vec)
        baseline_score = float(recs[-1]["marks_obtained"]) if recs else 60.0

        intervention_id = f"INT_{uuid.uuid4().hex[:10].upper()}"
        msg_id = f"MSG_{uuid.uuid4().hex[:10].upper()}"
        with self.db.transaction() as conn:
            conn.execute(
                "INSERT INTO rl_interventions (intervention_id, student_id, subject_id, "
                "state_vector, action_taken, q_values_json, discount_factor, baseline_score, "
                "status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')",
                (
                    intervention_id, student_id, subject_id, json.dumps(state_vec),
                    action_taken, json.dumps(rec["q_values"]), discount_factor, baseline_score,
                ),
            )
            conn.execute(
                "INSERT INTO inbox_messages (msg_id, sender_id, receiver_id, subject_id, "
                "intervention_id, priority, topic_focus, message_body, is_read) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
                (
                    msg_id, teacher_id, student_id, subject_id,
                    intervention_id, priority, topic_focus, message_body,
                ),
            )
        return {
            "msg_id": msg_id,
            "intervention_id": intervention_id,
            "action_label": RL_ACTIONS[action_taken]["label"],
            "priority": priority,
        }

    def get_student_inbox(self, student_id: str) -> list[dict[str, Any]]:
        """Return priority-sorted inbox messages for a student."""
        return self.db.fetch_all(
            """
            SELECT m.msg_id, m.sender_id, u.name AS sender_name, m.receiver_id,
                   m.subject_id, s.code AS subject_code, s.name AS subject_name,
                   m.intervention_id, m.priority, m.topic_focus, m.message_body,
                   m.is_read, m.created_at, i.action_taken, i.status AS intervention_status,
                   i.reward
            FROM inbox_messages m
            LEFT JOIN users u ON u.user_id = m.sender_id
            LEFT JOIN subjects s ON s.subject_id = m.subject_id
            LEFT JOIN rl_interventions i ON i.intervention_id = m.intervention_id
            WHERE m.receiver_id = ?
            ORDER BY CASE WHEN m.priority = 'attention_required' THEN 0 ELSE 1 END,
                     m.created_at DESC
            """,
            (student_id,),
        )

    def mark_read(self, msg_id: str) -> None:
        """Mark an inbox message as read."""
        self.db.execute("UPDATE inbox_messages SET is_read = 1 WHERE msg_id = ?", (msg_id,))
