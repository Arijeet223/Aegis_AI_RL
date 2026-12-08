"use client";

import { useEffect, useState } from "react";
import { Send, X } from "lucide-react";
import { flagStudentAttention } from "@/lib/api";
import type { RlActionMeta, RosterStudent, SubjectInfo } from "@/types";

export function FlagModal({
  student,
  teacherId,
  subject,
  actions,
  onClose,
  onDispatched,
}: {
  student: RosterStudent | null;
  teacherId: string;
  subject: SubjectInfo;
  actions: RlActionMeta[];
  onClose: () => void;
  onDispatched: () => Promise<void>;
}) {
  const [actionId, setActionId] = useState(1);
  const [topicFocus, setTopicFocus] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [priority, setPriority] = useState<"attention_required" | "normal">("attention_required");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    const rec = student.rl_recommendation;
    setActionId(rec.action_id);
    setPriority(student.risk_tier === "Safe" ? "normal" : "attention_required");
    setTopicFocus(`${subject.code} Core Recovery (${rec.short_label})`);
    setMessageBody(
      `Hi ${student.name.split(" ")[0]}, your ${subject.code} risk score is ${student.risk_pct}% ` +
        `(${student.risk_tier}). Key drivers: ${student.top_drivers.join("; ")}. ` +
        `Recommended step: ${rec.action_label}. Please review notes in the AI Study Room.`
    );
    setError(null);
  }, [student, subject]);

  if (!student) return null;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    setSending(true);
    setError(null);
    try {
      await flagStudentAttention({
        teacher_id: teacherId,
        student_id: student.student_id,
        subject_id: subject.subject_id,
        topic_focus: topicFocus,
        message_body: messageBody,
        priority,
        action_taken: actionId,
        discount_factor: 0.9,
      });
      await onDispatched();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to dispatch alert.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <form
        onSubmit={handleSend}
        className="bg-white border border-stone-200 rounded-xl w-full max-w-lg p-5 space-y-4"
      >
        <div className="flex items-start justify-between border-b border-stone-200 pb-3">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              Flag {student.name} for Attention
            </h3>
            <p className="text-xs text-stone-500 font-mono">
              {student.roll_no} · {subject.code} · Risk {student.risk_pct}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-stone-500 hover:bg-stone-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block">
            <span className="font-medium text-stone-700">RL Intervention Action</span>
            <select
              value={actionId}
              onChange={(e) => setActionId(Number(e.target.value))}
              className="mt-1 w-full px-3 py-2 border border-stone-300 rounded-lg bg-white"
            >
              {actions.map((a) => (
                <option key={a.id} value={a.id}>
                  A{a.id}: {a.label} (Cost {a.cost})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-medium text-stone-700">Alert Priority</span>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "attention_required" | "normal")
              }
              className="mt-1 w-full px-3 py-2 border border-stone-300 rounded-lg bg-white"
            >
              <option value="attention_required">Attention Required (Priority Banner)</option>
              <option value="normal">Normal Advisory</option>
            </select>
          </label>

          <label className="block">
            <span className="font-medium text-stone-700">Topic Focus</span>
            <input
              type="text"
              value={topicFocus}
              onChange={(e) => setTopicFocus(e.target.value)}
              required
              className="mt-1 w-full px-3 py-2 border border-stone-300 rounded-lg"
            />
          </label>

          <label className="block">
            <span className="font-medium text-stone-700">Message to Student Inbox</span>
            <textarea
              rows={4}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              required
              className="mt-1 w-full px-3 py-2 border border-stone-300 rounded-lg"
            />
          </label>
        </div>

        {error && (
          <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded p-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-medium disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? "Dispatching..." : "Dispatch Inbox Alert"}
          </button>
        </div>
      </form>
    </div>
  );
}
