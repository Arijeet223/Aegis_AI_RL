import type { StudentDashboardData, TeacherDashboardData, User } from "@/types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.detail || msg;
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export async function getHealth(): Promise<{
  status: string;
  ollama_online: boolean;
  rf_trained: boolean;
  rl_episodes: number;
  installed_models: string[];
}> {
  return apiRequest("/api/health");
}

export async function loginDemo(role: "student" | "teacher"): Promise<{ user: User }> {
  return apiRequest("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ demo_role: role }),
  });
}

export async function loginCredentials(
  email: string,
  password: string
): Promise<{ user: User }> {
  return apiRequest("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchStudentDashboard(
  studentId: string
): Promise<StudentDashboardData> {
  return apiRequest(`/api/student/dashboard/${encodeURIComponent(studentId)}`);
}

export async function markInboxRead(msgId: string): Promise<void> {
  await apiRequest("/api/student/inbox/read", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ msg_id: msgId }),
  });
}

export async function fetchTeacherDashboard(
  subjectId?: string
): Promise<TeacherDashboardData> {
  const q = subjectId ? `?subject_id=${encodeURIComponent(subjectId)}` : "";
  return apiRequest(`/api/teacher/dashboard${q}`);
}

export async function flagStudentAttention(payload: {
  teacher_id: string;
  student_id: string;
  subject_id: string;
  topic_focus: string;
  message_body: string;
  priority: "normal" | "attention_required";
  action_taken: number;
  discount_factor: number;
}): Promise<{ msg_id: string; intervention_id: string }> {
  return apiRequest("/api/teacher/flag", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
