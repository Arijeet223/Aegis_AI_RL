"""Grade screenshot OCR extraction and Ollama JSON staging service."""

from __future__ import annotations

import json
import re
import uuid
from datetime import date
from io import BytesIO
from typing import Any

import httpx
import numpy as np
from PIL import Image

from .config import CORE_SUBJECTS, OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, OLLAMA_TIMEOUT_SEC
from .db_manager import DatabaseManager


class GradeOCRService:
    """Extracts text from uploaded grade screenshots and parses structured marks."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self._ocr_engine: Any = None

    def _get_ocr(self) -> Any:
        if self._ocr_engine is None:
            from rapidocr_onnxruntime import RapidOCR

            self._ocr_engine = RapidOCR()
        return self._ocr_engine

    def extract_text(self, image_bytes: bytes) -> str:
        """Run RapidOCR on uploaded image bytes and return joined text lines."""
        arr = np.array(Image.open(BytesIO(image_bytes)).convert("RGB"))
        result, _ = self._get_ocr()(arr)
        if not result:
            return ""
        return "\n".join(str(item[1]) for item in result if len(item) >= 2)

    async def parse_and_stage(
        self, student_id: str, image_bytes: bytes, filename: str
    ) -> dict[str, Any]:
        """Run OCR + Ollama structured JSON parsing and save to ocr_staging."""
        ocr_error: str | None = None
        raw_text = ""
        try:
            raw_text = self.extract_text(image_bytes)
        except Exception as exc:
            ocr_error = f"OCR engine error: {exc}"

        entries: list[dict[str, Any]] = []
        parser_mode = "ollama_qwen2.5"
        if raw_text.strip():
            entries, parser_mode = await self._parse_with_ollama(raw_text)
        if not entries:
            entries = self._regex_fallback(raw_text)
            if not entries:
                entries = [{
                    "subject_code": "CS301",
                    "subject_name": "Database Management Systems",
                    "marks": 62.0,
                    "attendance": 74.0,
                    "confidence": 0.55,
                }]
                parser_mode = "manual_template_fallback"
            elif parser_mode == "ollama_qwen2.5":
                parser_mode = "regex_fallback"

        avg_conf = round(sum(float(e.get("confidence", 0.7)) for e in entries) / len(entries), 2)
        staging_id = f"STG_{uuid.uuid4().hex[:10].upper()}"
        self.db.execute(
            "INSERT INTO ocr_staging (staging_id, student_id, extracted_json, "
            "confidence_score, status) VALUES (?, ?, ?, ?, 'pending')",
            (staging_id, student_id, json.dumps(entries), avg_conf),
        )
        return {
            "staging_id": staging_id,
            "filename": filename,
            "raw_text": raw_text[:1200],
            "parser_mode": parser_mode,
            "ocr_warning": ocr_error,
            "confidence_score": avg_conf,
            "entries": entries,
        }

    async def _parse_with_ollama(self, raw_text: str) -> tuple[list[dict[str, Any]], str]:
        prompt = (
            "Extract university grade records from OCR text as JSON: "
            "{\"entries\": [{\"subject_code\": \"CS301\", \"subject_name\": str, "
            "\"marks\": number 0-100, \"attendance\": number 0-100, \"confidence\": 0-1}]}.\n\n"
            + raw_text[:2500]
        )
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
                raw = json.loads(resp.json()["message"]["content"]).get("entries", [])
                clean = [self._normalize_entry(x) for x in raw if isinstance(x, dict)]
                if clean:
                    return clean, "ollama_qwen2.5"
        except Exception:
            pass
        return [], "regex_fallback"

    @staticmethod
    def _regex_fallback(raw_text: str) -> list[dict[str, Any]]:
        entries: list[dict[str, Any]] = []
        subject_map = {s["code"]: s["name"] for s in CORE_SUBJECTS}
        for line in raw_text.splitlines():
            match = re.search(r"\b(CS\s*30[1-5])\b", line, re.IGNORECASE)
            if not match:
                continue
            code = match.group(1).upper().replace(" ", "")
            nums = [float(x) for x in re.findall(r"\b(\d{1,3}(?:\.\d+)?)\b", line)]
            nums = [n for n in nums if 0.0 <= n <= 100.0]
            entries.append({
                "subject_code": code,
                "subject_name": subject_map.get(code, code),
                "marks": round(nums[0] if len(nums) >= 1 else 65.0, 1),
                "attendance": round(nums[1] if len(nums) >= 2 else 78.0, 1),
                "confidence": 0.72,
            })
        return entries

    @staticmethod
    def _normalize_entry(item: dict[str, Any]) -> dict[str, Any]:
        code = str(item.get("subject_code", "CS301")).upper().replace(" ", "")
        name_map = {s["code"]: s["name"] for s in CORE_SUBJECTS}
        return {
            "subject_code": code,
            "subject_name": str(item.get("subject_name") or name_map.get(code, code)),
            "marks": round(max(0.0, min(100.0, float(item.get("marks", 60.0)))), 1),
            "attendance": round(max(0.0, min(100.0, float(item.get("attendance", 75.0)))), 1),
            "confidence": round(max(0.1, min(1.0, float(item.get("confidence", 0.88)))), 2),
        }

    def confirm_and_sync(
        self,
        staging_id: str,
        student_id: str,
        entries: list[dict[str, Any]],
        weekly_study_hours: float,
        assignment_completion: float,
    ) -> dict[str, Any]:
        """Commit verified OCR entries to academic_records and mark staging confirmed."""
        today_str = date.today().isoformat()
        code_to_id = {
            row["code"].upper(): row["subject_id"]
            for row in self.db.fetch_all("SELECT subject_id, code FROM subjects")
        }
        synced = 0
        with self.db.transaction() as conn:
            conn.execute(
                "UPDATE ocr_staging SET status = 'confirmed', extracted_json = ? WHERE staging_id = ?",
                (json.dumps(entries), staging_id),
            )
            for item in entries:
                sub_id = code_to_id.get(str(item["subject_code"]).upper())
                if not sub_id:
                    continue
                latest = self.db.fetch_one(
                    "SELECT quiz_avg FROM academic_records WHERE student_id = ? "
                    "AND subject_id = ? ORDER BY recorded_at DESC LIMIT 1",
                    (student_id, sub_id),
                )
                quiz_avg = float(latest["quiz_avg"]) if latest else float(item["marks"])
                conn.execute(
                    "INSERT INTO academic_records (student_id, subject_id, recorded_at, "
                    "marks_obtained, attendance_pct, weekly_study_hours, quiz_avg, "
                    "assignment_completion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        student_id, sub_id, today_str, float(item["marks"]),
                        float(item["attendance"]), weekly_study_hours, quiz_avg, assignment_completion,
                    ),
                )
                synced += 1
        return {"staging_id": staging_id, "status": "confirmed", "synced_records": synced}
