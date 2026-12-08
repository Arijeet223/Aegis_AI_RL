"""Core REST endpoints for auth, student/teacher dashboards, and inbox flagging."""

from __future__ import annotations

import re
import uuid
from datetime import date

from fastapi import APIRouter, HTTPException, Request

from .schemas import (
    CreateSubjectRequest,
    FlagStudentRequest,
    LoginRequest,
    MarkReadRequest,
    RegisterStudentRequest,
    SubmitEvaluationsRequest,
    UpdateSubjectRequest,
)
from .seed_data import hash_password


def build_core_router() -> APIRouter:
    router = APIRouter(prefix="/api", tags=["core"])

    @router.post("/auth/login")
    def login(payload: LoginRequest, request: Request) -> dict:
        svc = request.app.state.services
        if payload.demo_role == "student":
            user = svc.db.fetch_one(
                "SELECT user_id, name, email, role, roll_no, semester "
                "FROM users WHERE user_id = 'S001'"
            )
            if not user:
                raise HTTPException(status_code=404, detail="Demo student not found.")
            return {"user": user, "mode": "demo"}
        if payload.demo_role == "teacher":
            user = svc.db.fetch_one(
                "SELECT user_id, name, email, role, roll_no, semester "
                "FROM users WHERE user_id = 'T001'"
            )
            if not user:
                raise HTTPException(status_code=404, detail="Demo teacher not found.")
            return {"user": user, "mode": "demo"}

        if not payload.email or not payload.password:
            raise HTTPException(status_code=400, detail="Provide email and password or demo_role.")
        row = svc.db.fetch_one("SELECT * FROM users WHERE LOWER(email) = LOWER(?)", (payload.email,))
        if not row or row["password_hash"] != hash_password(payload.password):
            raise HTTPException(status_code=401, detail="Invalid email or password.")
        row.pop("password_hash", None)
        return {"user": row, "mode": "credentials"}

    @router.post("/auth/register")
    def register_student(payload: RegisterStudentRequest, request: Request) -> dict:
        svc = request.app.state.services
        email = payload.email.strip().lower()
        name = payload.name.strip()
        roll_no = payload.roll_no.strip().upper()
        if not email or not name or not roll_no:
            raise HTTPException(status_code=400, detail="Name, email, and roll number are required.")
        existing = svc.db.fetch_one(
            "SELECT user_id FROM users WHERE LOWER(email) = LOWER(?)", (email,)
        )
        if existing:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")

        user_id = f"S_{uuid.uuid4().hex[:8].upper()}"
        pw_hash = hash_password(payload.password)
        with svc.db.transaction() as conn:
            conn.execute(
                "INSERT INTO users (user_id, name, email, role, password_hash, roll_no, semester) "
                "VALUES (?, ?, ?, 'student', ?, ?, ?)",
                (user_id, name, email, pw_hash, roll_no, payload.semester),
            )
        user = svc.db.fetch_one(
            "SELECT user_id, name, email, role, roll_no, semester FROM users WHERE user_id = ?",
            (user_id,),
        )
        return {"user": user, "mode": "register"}

    @router.get("/student/dashboard/{student_id}")
    def student_dashboard(student_id: str, request: Request) -> dict:
        svc = request.app.state.services
        data = svc.dashboard_service.get_student_dashboard(student_id)
        if not data["student"]:
            raise HTTPException(status_code=404, detail="Student not found.")
        return data

    @router.post("/student/inbox/read")
    def mark_inbox_read(payload: MarkReadRequest, request: Request) -> dict:
        svc = request.app.state.services
        svc.inbox_service.mark_read(payload.msg_id)
        return {"ok": True, "msg_id": payload.msg_id}

    @router.get("/teacher/dashboard")
    def teacher_dashboard(request: Request, subject_id: str | None = None) -> dict:
        svc = request.app.state.services
        return svc.dashboard_service.get_teacher_dashboard(subject_id)

    @router.post("/teacher/flag")
    def flag_student(payload: FlagStudentRequest, request: Request) -> dict:
        svc = request.app.state.services
        return svc.inbox_service.flag_student(
            teacher_id=payload.teacher_id,
            student_id=payload.student_id,
            subject_id=payload.subject_id,
            topic_focus=payload.topic_focus,
            message_body=payload.message_body,
            priority=payload.priority,
            action_taken=payload.action_taken,
            discount_factor=payload.discount_factor,
        )

    @router.get("/subjects")
    def list_subjects(request: Request) -> dict:
        svc = request.app.state.services
        subjects = svc.db.fetch_all("SELECT * FROM subjects ORDER BY code ASC")
        comps = svc.db.fetch_all("SELECT * FROM marking_components ORDER BY component_id ASC")
        for sub in subjects:
            sub["marking_components"] = [c for c in comps if c["subject_id"] == sub["subject_id"]]
        return {"subjects": subjects}

    @router.post("/subjects")
    def create_subject(payload: CreateSubjectRequest, request: Request) -> dict:
        svc = request.app.state.services
        code = payload.code.strip().upper()
        name = payload.name.strip()
        if not code or not name:
            raise HTTPException(status_code=400, detail="Subject code and name are required.")
        existing = svc.db.fetch_one("SELECT subject_id FROM subjects WHERE UPPER(code) = ?", (code,))
        if existing:
            raise HTTPException(status_code=409, detail=f"Subject {code} already exists.")
        slug = re.sub(r"[^A-Z0-9_]", "", code) or uuid.uuid4().hex[:6].upper()
        subject_id = f"SUB_{slug}"
        if svc.db.fetch_one("SELECT subject_id FROM subjects WHERE subject_id = ?", (subject_id,)):
            subject_id = f"SUB_{slug}_{uuid.uuid4().hex[:4].upper()}"

        with svc.db.transaction() as conn:
            conn.execute(
                "INSERT INTO subjects (subject_id, code, name, teacher_id) VALUES (?, ?, ?, ?)",
                (subject_id, code, name, payload.teacher_id),
            )
            if payload.components:
                for idx, comp in enumerate(payload.components, start=1):
                    cid = comp.component_id or f"{subject_id}_COMP_{idx}_{uuid.uuid4().hex[:4]}"
                    conn.execute(
                        "INSERT INTO marking_components (component_id, subject_id, name, weight_pct, max_marks) "
                        "VALUES (?, ?, ?, ?, ?)",
                        (cid, subject_id, comp.name.strip(), comp.weight_pct, comp.max_marks),
                    )
        if not payload.components:
            svc.seeder.ensure_default_marking_components()

        sub = svc.db.fetch_one("SELECT * FROM subjects WHERE subject_id = ?", (subject_id,))
        sub["marking_components"] = svc.db.fetch_all(
            "SELECT * FROM marking_components WHERE subject_id = ? ORDER BY component_id ASC",
            (subject_id,),
        )
        return {"subject": sub}

    @router.put("/subjects/{subject_id}")
    def update_subject(subject_id: str, payload: UpdateSubjectRequest, request: Request) -> dict:
        svc = request.app.state.services
        sub = svc.db.fetch_one("SELECT * FROM subjects WHERE subject_id = ?", (subject_id,))
        if not sub:
            raise HTTPException(status_code=404, detail="Subject not found.")

        new_code = payload.code.strip().upper() if payload.code is not None else sub["code"]
        new_name = payload.name.strip() if payload.name is not None else sub["name"]
        if new_code != sub["code"]:
            dup = svc.db.fetch_one(
                "SELECT subject_id FROM subjects WHERE UPPER(code) = ? AND subject_id != ?",
                (new_code, subject_id),
            )
            if dup:
                raise HTTPException(status_code=409, detail=f"Subject {new_code} already exists.")

        with svc.db.transaction() as conn:
            conn.execute(
                "UPDATE subjects SET code = ?, name = ? WHERE subject_id = ?",
                (new_code, new_name, subject_id),
            )
            if payload.components is not None:
                conn.execute("DELETE FROM marking_components WHERE subject_id = ?", (subject_id,))
                for idx, comp in enumerate(payload.components, start=1):
                    cid = comp.component_id or f"{subject_id}_COMP_{idx}_{uuid.uuid4().hex[:4]}"
                    conn.execute(
                        "INSERT INTO marking_components (component_id, subject_id, name, weight_pct, max_marks) "
                        "VALUES (?, ?, ?, ?, ?)",
                        (cid, subject_id, comp.name.strip(), comp.weight_pct, comp.max_marks),
                    )

        updated = svc.db.fetch_one("SELECT * FROM subjects WHERE subject_id = ?", (subject_id,))
        updated["marking_components"] = svc.db.fetch_all(
            "SELECT * FROM marking_components WHERE subject_id = ? ORDER BY component_id ASC",
            (subject_id,),
        )
        return {"subject": updated}

    @router.post("/student/evaluations")
    def submit_evaluations(payload: SubmitEvaluationsRequest, request: Request) -> dict:
        svc = request.app.state.services
        stu = svc.db.fetch_one(
            "SELECT user_id FROM users WHERE user_id = ? AND role = 'student'",
            (payload.student_id,),
        )
        if not stu:
            raise HTTPException(status_code=404, detail="Student not found.")
        sub = svc.db.fetch_one(
            "SELECT subject_id FROM subjects WHERE subject_id = ?", (payload.subject_id,)
        )
        if not sub:
            raise HTTPException(status_code=404, detail="Subject not found.")

        try:
            rec_date = (
                date.fromisoformat(payload.recorded_at).isoformat()
                if payload.recorded_at
                else date.today().isoformat()
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid recorded_at date.") from exc

        comps = {
            c["component_id"]: c
            for c in svc.db.fetch_all(
                "SELECT * FROM marking_components WHERE subject_id = ?",
                (payload.subject_id,),
            )
        }
        for item in payload.scores:
            comp = comps.get(item.component_id)
            if not comp:
                raise HTTPException(
                    status_code=400,
                    detail=f"Component {item.component_id} does not belong to subject.",
                )
            if item.marks_obtained > float(comp["max_marks"]):
                raise HTTPException(
                    status_code=400,
                    detail=f"{comp['name']} score cannot exceed {comp['max_marks']}.",
                )

        with svc.db.transaction() as conn:
            for item in payload.scores:
                score_id = f"SCR_{uuid.uuid4().hex[:10].upper()}"
                conn.execute(
                    "INSERT INTO component_scores "
                    "(score_id, student_id, subject_id, component_id, marks_obtained, recorded_at) "
                    "VALUES (?, ?, ?, ?, ?, ?) "
                    "ON CONFLICT(student_id, subject_id, component_id) DO UPDATE SET "
                    "marks_obtained = excluded.marks_obtained, "
                    "recorded_at = excluded.recorded_at, "
                    "updated_at = CURRENT_TIMESTAMP",
                    (
                        score_id,
                        payload.student_id,
                        payload.subject_id,
                        item.component_id,
                        float(item.marks_obtained),
                        rec_date,
                    ),
                )

        saved_rows = svc.db.fetch_all(
            "SELECT cs.marks_obtained, mc.weight_pct, mc.max_marks "
            "FROM component_scores cs "
            "JOIN marking_components mc ON mc.component_id = cs.component_id "
            "WHERE cs.student_id = ? AND cs.subject_id = ?",
            (payload.student_id, payload.subject_id),
        )
        total_weight = sum(float(r["weight_pct"]) for r in saved_rows)
        if total_weight > 0:
            weighted = sum(
                (float(r["marks_obtained"]) / float(r["max_marks"])) * 100.0 * float(r["weight_pct"])
                for r in saved_rows
            ) / total_weight
        else:
            weighted = sum(
                (float(r["marks_obtained"]) / float(r["max_marks"])) * 100.0
                for r in saved_rows
            ) / max(len(saved_rows), 1)
        weighted_marks = round(max(0.0, min(100.0, weighted)), 1)

        latest = svc.db.fetch_one(
            "SELECT * FROM academic_records WHERE student_id = ? AND subject_id = ? "
            "ORDER BY recorded_at DESC, record_id DESC LIMIT 1",
            (payload.student_id, payload.subject_id),
        )
        attendance = (
            float(payload.attendance_pct)
            if payload.attendance_pct is not None
            else (float(latest["attendance_pct"]) if latest else 85.0)
        )
        study_hours = float(latest["weekly_study_hours"]) if latest else 7.0
        quiz_avg = float(latest["quiz_avg"]) if latest else weighted_marks
        assign_comp = float(latest["assignment_completion"]) if latest else 80.0

        existing_day = svc.db.fetch_one(
            "SELECT record_id FROM academic_records "
            "WHERE student_id = ? AND subject_id = ? AND recorded_at = ? "
            "ORDER BY record_id DESC LIMIT 1",
            (payload.student_id, payload.subject_id, rec_date),
        )
        with svc.db.transaction() as conn:
            if existing_day:
                conn.execute(
                    "UPDATE academic_records SET marks_obtained = ?, attendance_pct = ? "
                    "WHERE record_id = ?",
                    (weighted_marks, attendance, existing_day["record_id"]),
                )
            else:
                conn.execute(
                    "INSERT INTO academic_records "
                    "(student_id, subject_id, recorded_at, marks_obtained, attendance_pct, "
                    "weekly_study_hours, quiz_avg, assignment_completion) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        payload.student_id,
                        payload.subject_id,
                        rec_date,
                        weighted_marks,
                        attendance,
                        study_hours,
                        quiz_avg,
                        assign_comp,
                    ),
                )
        svc.risk_engine.train_from_db()
        return {
            "ok": True,
            "subject_id": payload.subject_id,
            "recorded_at": rec_date,
            "weighted_marks": weighted_marks,
        }

    return router
