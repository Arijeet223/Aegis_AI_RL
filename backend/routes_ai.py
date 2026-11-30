"""AI REST endpoints for OCR grade staging, RL simulator, and Ollama+FAISS RAG."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse

from .config import UPLOAD_DIR
from .schemas import (
    OcrConfirmRequest,
    RagChatRequest,
    RagQuizRequest,
    RagQuizSubmitRequest,
    RlSimulateRequest,
)


def _get_subject(request: Request, subject_id: str) -> dict[str, Any]:
    svc = request.app.state.services
    sub = svc.db.fetch_one("SELECT * FROM subjects WHERE subject_id = ?", (subject_id,))
    if not sub:
        raise HTTPException(status_code=404, detail=f"Subject {subject_id} not found.")
    return sub


def build_ai_router() -> APIRouter:
    router = APIRouter(prefix="/api", tags=["ai"])

    @router.post("/ocr/parse-grades")
    async def parse_grades(
        request: Request,
        student_id: str = Form(...),
        file: UploadFile = File(...),
    ) -> dict:
        svc = request.app.state.services
        img_bytes = await file.read()
        if not img_bytes:
            raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
        return await svc.ocr_service.parse_and_stage(
            student_id=student_id,
            image_bytes=img_bytes,
            filename=file.filename or "grade_card.png",
        )

    @router.post("/ocr/confirm")
    def confirm_grades(payload: OcrConfirmRequest, request: Request) -> dict:
        svc = request.app.state.services
        res = svc.ocr_service.confirm_and_sync(
            staging_id=payload.staging_id,
            student_id=payload.student_id,
            entries=[e.model_dump() for e in payload.entries],
            weekly_study_hours=payload.weekly_study_hours,
            assignment_completion=payload.assignment_completion,
        )
        svc.risk_engine.train_from_db()
        return res

    @router.post("/rl/simulate")
    def simulate_rl(payload: RlSimulateRequest, request: Request) -> dict:
        svc = request.app.state.services
        recs = svc.db.fetch_all(
            "SELECT * FROM academic_records WHERE student_id = ? AND subject_id = ? "
            "ORDER BY recorded_at ASC, record_id ASC",
            (payload.student_id, payload.subject_id),
        )
        risk = svc.risk_engine.predict(recs)
        state_vec = svc.rl_agent.build_state_vector(risk["features"], risk["risk_prob"])
        return svc.rl_agent.simulate_two_weeks(
            student_id=payload.student_id,
            subject_id=payload.subject_id,
            state_vec=state_vec,
            action_taken=payload.action_taken,
            gamma=payload.gamma,
            compliance=payload.compliance,
        )

    @router.post("/rag/upload")
    async def upload_material(
        request: Request,
        subject_id: str = Form(...),
        uploader_id: str = Form(...),
        uploader_role: str = Form(...),
        title: str = Form(...),
        file: UploadFile = File(...),
    ) -> dict:
        svc = request.app.state.services
        sub = _get_subject(request, subject_id)
        ext = Path(file.filename or "notes.txt").suffix.lower() or ".txt"
        if ext not in {".txt", ".md", ".pdf"}:
            raise HTTPException(status_code=400, detail="Supported formats: .txt, .md, .pdf")
        dest = UPLOAD_DIR / f"{sub['code']}_{uuid.uuid4().hex[:8]}{ext}"
        dest.write_bytes(await file.read())
        try:
            return await svc.rag_store.ingest_file(
                subject_id=subject_id,
                subject_code=sub["code"],
                uploader_id=uploader_id,
                uploader_role=uploader_role,
                title=title.strip() or (file.filename or "Course Note"),
                file_path=dest,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=503,
                detail=f"FAISS/Ollama indexing failed: {exc}. Ensure Ollama is running with nomic-embed-text.",
            ) from exc

    @router.get("/rag/materials/{subject_id}")
    def list_materials(subject_id: str, request: Request) -> dict:
        svc = request.app.state.services
        rows = svc.db.fetch_all(
            "SELECT doc_id, subject_id, uploader_role, title, chunk_count, uploaded_at "
            "FROM study_materials WHERE subject_id = ? ORDER BY uploaded_at DESC",
            (subject_id,),
        )
        return {"materials": rows}

    @router.post("/rag/chat")
    async def rag_chat(payload: RagChatRequest, request: Request) -> dict:
        svc = request.app.state.services
        sub = _get_subject(request, payload.subject_id)
        return await svc.tutor_service.chat(
            subject_id=sub["subject_id"],
            subject_code=sub["code"],
            subject_name=sub["name"],
            question=payload.question,
        )

    @router.post("/rag/chat/stream")
    async def rag_chat_stream(payload: RagChatRequest, request: Request) -> StreamingResponse:
        svc = request.app.state.services
        sub = _get_subject(request, payload.subject_id)
        gen = svc.tutor_service.stream_chat(
            subject_id=sub["subject_id"],
            subject_code=sub["code"],
            subject_name=sub["name"],
            question=payload.question,
        )
        return StreamingResponse(gen, media_type="application/x-ndjson")

    @router.post("/rag/quiz")
    async def rag_quiz(payload: RagQuizRequest, request: Request) -> dict:
        svc = request.app.state.services
        sub = _get_subject(request, payload.subject_id)
        return await svc.quiz_generator.generate_quiz(
            subject_id=sub["subject_id"],
            subject_code=sub["code"],
            subject_name=sub["name"],
            topic=payload.topic,
        )

    @router.post("/rag/quiz/submit")
    def submit_quiz(payload: RagQuizSubmitRequest, request: Request) -> dict:
        svc = request.app.state.services
        res = svc.quiz_generator.submit_quiz(
            student_id=payload.student_id,
            subject_id=payload.subject_id,
            answers=payload.answers,
            correct_indices=payload.correct_indices,
        )
        svc.risk_engine.train_from_db()
        return res

    return router
