"""Pydantic request and response schemas for AegisLearn AI APIs."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str | None = None
    password: str | None = None
    demo_role: Literal["student", "teacher"] | None = None


class RegisterStudentRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=4, max_length=150)
    password: str = Field(min_length=4, max_length=100)
    roll_no: str = Field(min_length=2, max_length=40)
    semester: int = Field(default=5, ge=1, le=10)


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


class MarkingComponentIn(BaseModel):
    component_id: str | None = None
    name: str = Field(min_length=1, max_length=80)
    weight_pct: float = Field(ge=0, le=100)
    max_marks: float = Field(default=100.0, gt=0, le=1000)


class CreateSubjectRequest(BaseModel):
    code: str = Field(min_length=2, max_length=20)
    name: str = Field(min_length=2, max_length=120)
    teacher_id: str = "T001"
    components: list[MarkingComponentIn] = Field(default_factory=list)


class UpdateSubjectRequest(BaseModel):
    code: str | None = Field(default=None, min_length=2, max_length=20)
    name: str | None = Field(default=None, min_length=2, max_length=120)
    components: list[MarkingComponentIn] | None = None


class ComponentScoreInput(BaseModel):
    component_id: str
    marks_obtained: float = Field(ge=0, le=1000)


class SubmitEvaluationsRequest(BaseModel):
    student_id: str
    subject_id: str
    recorded_at: str | None = None
    attendance_pct: float | None = Field(default=None, ge=0, le=100)
    scores: list[ComponentScoreInput] = Field(min_length=1)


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
