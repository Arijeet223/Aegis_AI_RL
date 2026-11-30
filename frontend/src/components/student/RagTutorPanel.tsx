"use client";

import { useState } from "react";
import { Brain, Send, Sparkles } from "lucide-react";
import { NoteUploader } from "@/components/student/NoteUploader";
import { streamRagChat } from "@/lib/api";
import type { RagCitation, StudyMaterial, SubjectCard } from "@/types";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  citations?: RagCitation[];
}

export function RagTutorPanel({
  studentId,
  subjects,
  activeSubjectId,
  onSubjectChange,
  materials,
  onMaterialsChange,
  onOpenQuiz,
}: {
  studentId: string;
  subjects: SubjectCard[];
  activeSubjectId: string;
  onSubjectChange: (id: string) => void;
  materials: StudyMaterial[];
  onMaterialsChange: () => Promise<void>;
  onOpenQuiz: (topic?: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [streaming, setStreaming] = useState(false);
  const activeSubject = subjects.find((s) => s.subject_id === activeSubjectId) || subjects[0];

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || !activeSubject || streaming) return;
    const q = question.trim();
    setQuestion("");
    setStreaming(true);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: q },
      { role: "assistant", content: "", citations: [] },
    ]);

    try {
      await streamRagChat(
        { subject_id: activeSubject.subject_id, question: q, student_id: studentId },
        (tok) => {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            copy[copy.length - 1] = { ...last, content: last.content + tok };
            return copy;
          });
        },
        (cits) => {
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = { ...copy[copy.length - 1], citations: cits };
            return copy;
          });
        }
      );
    } catch (err) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          content: err instanceof Error ? err.message : "Tutor request failed.",
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <section
      id="ai-study-room"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Brain className="w-4 h-4 text-cobalt-800" />
            AI Study Room (Ollama + Subject FAISS)
          </h2>
          <p className="text-xs text-slate-500">
            Grounded answers prioritize Verified Faculty Notes over Peer Notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeSubject?.subject_id || ""}
            onChange={(e) => onSubjectChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
          >
            {subjects.map((sub) => (
              <option key={sub.subject_id} value={sub.subject_id}>
                {sub.code} · {sub.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onOpenQuiz()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cobalt-800 hover:bg-cobalt-900 text-white text-xs font-medium"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Launch 5-Q Diagnostic Quiz
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <NoteUploader
          studentId={studentId}
          activeSubject={activeSubject}
          materials={materials}
          onMaterialsChange={onMaterialsChange}
        />

        <div className="lg:col-span-8 flex flex-col justify-between min-h-[300px]">
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1 mb-3">
            {messages.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4">
                Ask any concept question in{" "}
                <span className="font-mono font-semibold text-slate-700">
                  {activeSubject?.code}
                </span>{" "}
                (for example: &ldquo;Explain BCNF vs 3NF with an example&rdquo;). Answers cite
                indexed FAISS chunks.
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-cobalt-50 border border-cobalt-100 text-slate-900 ml-8"
                      : "bg-slate-50 border border-slate-200 text-slate-800 mr-4"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content || "Thinking..."}</p>
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.citations.map((c, ci) => (
                        <span
                          key={ci}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-mono text-slate-600"
                        >
                          {c.title} ({c.role_tag})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={`Ask ${activeSubject?.code} tutor a question...`}
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cobalt-700"
            />
            <button
              type="submit"
              disabled={streaming || !question.trim()}
              className="px-3.5 py-2 rounded-lg bg-cobalt-800 hover:bg-cobalt-900 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              Ask
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
