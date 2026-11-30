"""Pydantic request and response schemas for AegisLearn AI APIs."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str | None = None
    password: str | None = None
    demo_role: Literal["student", "teacher"] | None = None


class UserOut(BaseModel):
    user_id: str
    name: str
    email: str
    role: Literal["student", "teacher"]
    roll_no: str | None = None
    semester: int | None = None


class SubjectOut(BaseModel):
    subject_id: str
    code: str
    name: str
    teacher_id: str


class OcrParsedEntry(BaseModel):
    subject_code: str
    subject_name: str
    marks: float = Field(ge=0, le=100)
    attendance: float = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=1)


class OcrConfirmRequest(BaseModel):
    staging_id: str
    student_id: str
    entries: list[OcrParsedEntry]
    weekly_study_hours: float = Field(default=7.0, ge=0, le=60)
    assignment_completion: float = Field(default=80.0, ge=0, le=100)


class FlagStudentRequest(BaseModel):
    teacher_id: str
    student_id: str
    subject_id: str
    topic_focus: str
    message_body: str
    priority: Literal["normal", "attention_required"] = "attention_required"
    action_taken: int = Field(default=1, ge=0, le=3)
    discount_factor: float = Field(default=0.9, ge=0.1, le=0.99)


class MarkReadRequest(BaseModel):
    msg_id: str


class RlSimulateRequest(BaseModel):
    student_id: str
    subject_id: str
    action_taken: int = Field(ge=0, le=3)
    gamma: float = Field(default=0.9, ge=0.1, le=0.99)
    compliance: Literal["high", "medium", "low"] = "high"


class RagChatRequest(BaseModel):
    subject_id: str
    question: str = Field(min_length=2, max_length=1500)
    student_id: str | None = None


class RagQuizRequest(BaseModel):
    subject_id: str
    topic: str | None = None
    student_id: str | None = None


class RagQuizSubmitRequest(BaseModel):
    student_id: str
    subject_id: str
    answers: list[int]
    correct_indices: list[int]
