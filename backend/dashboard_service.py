"""Student and Teacher dashboard telemetry aggregators."""

from __future__ import annotations

import json
from collections import defaultdict
from typing import Any

from .bell_curve import build_bell_curve
from .config import RL_ACTIONS
from .db_manager import DatabaseManager
from .inbox_service import InboxService
from .risk_engine import RiskPredictor
from .rl_engine import InterventionRLAgent


class DashboardService:
    """Computes live student and teacher dashboard payloads from SQLite, RF, and RL."""

    def __init__(
        self,
        db: DatabaseManager,
        risk_engine: RiskPredictor,
        rl_agent: InterventionRLAgent,
        inbox_service: InboxService,
    ) -> None:
        self.db = db
        self.risk_engine = risk_engine
        self.rl_agent = rl_agent
        self.inbox_service = inbox_service

    def get_student_dashboard(self, student_id: str) -> dict[str, Any]:
        """Build temporal trajectories, RF risk cards, RL banner, and inbox summary."""
        student = self.db.fetch_one(
            "SELECT user_id, name, email, role, roll_no, semester FROM users WHERE user_id = ?",
            (student_id,),
        )
        subjects = self.db.fetch_all("SELECT * FROM subjects ORDER BY code ASC")
        comp_rows = self.db.fetch_all(
            "SELECT * FROM marking_components ORDER BY component_id ASC"
        )
        score_rows = self.db.fetch_all(
            "SELECT component_id, marks_obtained, recorded_at FROM component_scores "
            "WHERE student_id = ?",
            (student_id,),
        )
        score_map = {s["component_id"]: s for s in score_rows}
        comp_by_subject: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for comp in comp_rows:
            entry = dict(comp)
            saved = score_map.get(comp["component_id"])
            entry["submitted_marks"] = round(float(saved["marks_obtained"]), 1) if saved else None
            entry["recorded_at"] = str(saved["recorded_at"]) if saved else None
            comp_by_subject[comp["subject_id"]].append(entry)
        rows = self.db.fetch_all(
            "SELECT * FROM academic_records WHERE student_id = ? "
            "ORDER BY recorded_at ASC, record_id ASC",
            (student_id,),
        )
        by_subject: dict[str, list[dict[str, Any]]] = defaultdict(list)
        timeline_map: dict[str, dict[str, Any]] = {}
        code_map = {s["subject_id"]: s["code"] for s in subjects}

        for r in rows:
            by_subject[r["subject_id"]].append(r)
            dt = str(r["recorded_at"])
            bucket = timeline_map.setdefault(dt, {"date": dt})
            bucket[code_map.get(r["subject_id"], r["subject_id"])] = round(float(r["marks_obtained"]), 1)

        temporal_series = [timeline_map[k] for k in sorted(timeline_map.keys())]
        subject_cards: list[dict[str, Any]] = []
        for sub in subjects:
            recs = by_subject.get(sub["subject_id"], [])
            risk = self.risk_engine.predict(recs)
            state_vec = self.rl_agent.build_state_vector(risk["features"], risk["risk_prob"])
            rl_rec = self.rl_agent.recommend(state_vec)
            latest = recs[-1] if recs else {}
            subject_cards.append({
                "subject_id": sub["subject_id"],
                "code": sub["code"],
                "name": sub["name"],
                "latest_marks": round(float(latest.get("marks_obtained", 0)), 1),
                "attendance_pct": round(float(latest.get("attendance_pct", 0)), 1),
                "weekly_study_hours": round(float(latest.get("weekly_study_hours", 0)), 1),
                "quiz_avg": round(float(latest.get("quiz_avg", 0)), 1),
                "assignment_completion": round(float(latest.get("assignment_completion", 0)), 1),
                "risk": risk,
                "rl_recommendation": rl_rec,
                "marking_components": comp_by_subject.get(sub["subject_id"], []),
            })

        highest = max(subject_cards, key=lambda c: c["risk"]["risk_prob"], default=None)
        inbox = self.inbox_service.get_student_inbox(student_id)
        materials = self.db.fetch_all(
            "SELECT m.*, s.code AS subject_code FROM study_materials m "
            "JOIN subjects s ON s.subject_id = m.subject_id ORDER BY m.uploaded_at DESC"
        )
        interventions = self.db.fetch_all(
            "SELECT i.*, s.code AS subject_code FROM rl_interventions i "
            "JOIN subjects s ON s.subject_id = i.subject_id "
            "WHERE i.student_id = ? ORDER BY i.created_at DESC LIMIT 8",
            (student_id,),
        )
        return {
            "student": student,
            "subjects": subject_cards,
            "temporal_series": temporal_series,
            "priority_banner": highest,
            "inbox": inbox,
            "unread_count": sum(1 for m in inbox if not m["is_read"]),
            "study_materials": materials,
            "recent_interventions": interventions,
        }

    def get_teacher_dashboard(self, subject_id: str | None = None) -> dict[str, Any]:
        """Build class Gaussian bell curve, sortable student roster, and RL diagnostics."""
        subjects = self.db.fetch_all("SELECT * FROM subjects ORDER BY code ASC")
        comp_rows = self.db.fetch_all(
            "SELECT * FROM marking_components ORDER BY component_id ASC"
        )
        comp_by_subject: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for comp in comp_rows:
            comp_by_subject[comp["subject_id"]].append(comp)
        for sub in subjects:
            sub["marking_components"] = comp_by_subject.get(sub["subject_id"], [])
        active_sub = next((s for s in subjects if s["subject_id"] == subject_id), subjects[0])
        students = self.db.fetch_all(
            "SELECT user_id, name, email, roll_no, semester FROM users "
            "WHERE role = 'student' ORDER BY roll_no ASC"
        )
        rows = self.db.fetch_all(
            "SELECT * FROM academic_records WHERE subject_id = ? "
            "ORDER BY student_id, recorded_at ASC, record_id ASC",
            (active_sub["subject_id"],),
        )
        by_student: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for r in rows:
            by_student[r["student_id"]].append(r)

        roster: list[dict[str, Any]] = []
        marks_list: list[float] = []
        for stu in students:
            recs = by_student.get(stu["user_id"], [])
            if not recs:
                continue
            risk = self.risk_engine.predict(recs)
            state_vec = self.rl_agent.build_state_vector(risk["features"], risk["risk_prob"])
            rl_rec = self.rl_agent.recommend(state_vec)
            latest = recs[-1]
            marks = round(float(latest["marks_obtained"]), 1)
            marks_list.append(marks)
            roster.append({
                "student_id": stu["user_id"],
                "name": stu["name"],
                "roll_no": stu["roll_no"],
                "email": stu["email"],
                "marks": marks,
                "attendance_pct": round(float(latest["attendance_pct"]), 1),
                "quiz_avg": round(float(latest["quiz_avg"]), 1),
                "weekly_study_hours": round(float(latest["weekly_study_hours"]), 1),
                "trend_4wk": risk["trend_4wk"],
                "risk_prob": risk["risk_prob"],
                "risk_pct": risk["risk_pct"],
                "risk_tier": risk["risk_tier"],
                "top_drivers": risk["top_drivers"],
                "state_vector": state_vec,
                "rl_recommendation": rl_rec,
            })

        roster.sort(key=lambda r: r["risk_prob"], reverse=True)
        rl_logs = self.db.fetch_all(
            "SELECT i.*, u.name AS student_name, s.code AS subject_code "
            "FROM rl_interventions i JOIN users u ON u.user_id = i.student_id "
            "JOIN subjects s ON s.subject_id = i.subject_id ORDER BY i.created_at DESC LIMIT 10"
        )
        for log in rl_logs:
            log["q_values"] = json.loads(log["q_values_json"])
            log["action_label"] = RL_ACTIONS.get(log["action_taken"], {}).get("short_label", "Action")

        return {
            "subjects": subjects,
            "active_subject": active_sub,
            "bell_curve": build_bell_curve(marks_list, roster),
            "roster": roster,
            "cohort_summary": {
                "total": len(roster),
                "high_risk": sum(1 for r in roster if r["risk_tier"] == "High Risk"),
                "watchlist": sum(1 for r in roster if r["risk_tier"] == "Watchlist"),
                "safe": sum(1 for r in roster if r["risk_tier"] == "Safe"),
            },
            "rl_diagnostics": {
                "episodes_trained": self.rl_agent.episodes_trained,
                "alpha": self.rl_agent.alpha,
                "default_gamma": self.rl_agent.default_gamma,
                "epsilon": self.rl_agent.epsilon,
                "actions": list(RL_ACTIONS.values()),
                "recent_logs": rl_logs,
            },
        }
