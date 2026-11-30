import type {
  OcrEntry,
  OcrStagingResponse,
  QuizQuestion,
  RagCitation,
  RlSimulationResult,
  StudyMaterial,
} from "@/types";
import { API_BASE, apiRequest } from "./apiClient";

export async function parseGradeScreenshot(
  studentId: string,
  file: File
): Promise<OcrStagingResponse> {
  const form = new FormData();
  form.append("student_id", studentId);
  form.append("file", file);
  return apiRequest("/api/ocr/parse-grades", { method: "POST", body: form });
}

export async function confirmGradeEntries(payload: {
  staging_id: string;
  student_id: string;
  entries: OcrEntry[];
  weekly_study_hours: number;
  assignment_completion: number;
}): Promise<{ synced_records: number }> {
  return apiRequest("/api/ocr/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function simulateRlOutcome(payload: {
  student_id: string;
  subject_id: string;
  action_taken: number;
  gamma: number;
  compliance: "high" | "medium" | "low";
}): Promise<RlSimulationResult> {
  return apiRequest("/api/rl/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function uploadStudyMaterial(form: FormData): Promise<{
  doc_id: string;
  chunk_count: number;
  role_tag: string;
}> {
  return apiRequest("/api/rag/upload", { method: "POST", body: form });
}

export async function listMaterials(
  subjectId: string
): Promise<{ materials: StudyMaterial[] }> {
  return apiRequest(`/api/rag/materials/${encodeURIComponent(subjectId)}`);
}

export async function streamRagChat(
  payload: { subject_id: string; question: string; student_id?: string },
  onToken: (tok: string) => void,
  onCitations: (cits: RagCitation[]) => void
): Promise<{ ollamaOnline: boolean }> {
  const res = await fetch(`${API_BASE}/api/rag/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok || !res.body) {
    throw new Error(`RAG chat failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let ollamaOnline = true;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const evt = JSON.parse(line);
      if (evt.type === "citations") onCitations(evt.citations || []);
      if (evt.type === "token") onToken(evt.token || "");
      if (evt.type === "done") ollamaOnline = Boolean(evt.ollama_online);
    }
  }
  return { ollamaOnline };
}

export async function generateRagQuiz(payload: {
  subject_id: string;
  topic?: string;
  student_id?: string;
}): Promise<{
  questions: QuizQuestion[];
  citations: RagCitation[];
  ollama_online: boolean;
}> {
  return apiRequest("/api/rag/quiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function submitRagQuiz(payload: {
  student_id: string;
  subject_id: string;
  answers: number[];
  correct_indices: number[];
}): Promise<{
  correct: number;
  total: number;
  quiz_score: number;
  new_quiz_avg: number;
}> {
  return apiRequest("/api/rag/quiz/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
