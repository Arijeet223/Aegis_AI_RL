"""Core REST endpoints for auth, student/teacher dashboards, and inbox flagging."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from .schemas import FlagStudentRequest, LoginRequest, MarkReadRequest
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

    return router
