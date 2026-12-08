"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { submitEvaluationScores } from "@/lib/api";
import type { SubjectCard } from "@/types";

export function SubmitScoresModal({
  open,
  studentId,
  subjects,
  initialSubjectId,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  studentId: string;
  subjects: SubjectCard[];
  initialSubjectId: string | null;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}) {
  const [subjectId, setSubjectId] = useState(initialSubjectId || subjects[0]?.subject_id || "");
  const [recordedAt, setRecordedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendancePct, setAttendancePct] = useState(85);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSub = subjects.find((s) => s.subject_id === subjectId) || subjects[0];
  const components = activeSub?.marking_components || [];

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubjectId(initialSubjectId || subjects[0]?.subject_id || "");
    setRecordedAt(new Date().toISOString().slice(0, 10));
  }, [open, initialSubjectId, subjects]);

  useEffect(() => {
    if (!open || !activeSub) return;
    setAttendancePct(activeSub.attendance_pct > 0 ? activeSub.attendance_pct : 85);
    const next: Record<string, string> = {};
    for (const c of activeSub.marking_components || []) {
      if (c.component_id) {
        next[c.component_id] =
          c.submitted_marks !== null && c.submitted_marks !== undefined
            ? String(c.submitted_marks)
            : "";
      }
    }
    setInputs(next);
  }, [open, activeSub]);

  if (!open || !activeSub) return null;

  let weightedSum = 0;
  let weightTotal = 0;
  let enteredCount = 0;
  for (const c of components) {
    if (!c.component_id) continue;
    const raw = inputs[c.component_id];
    if (raw === undefined || raw.trim() === "") continue;
    const val = Number(raw);
    if (Number.isNaN(val)) continue;
    const pct = Math.max(0, Math.min(100, (val / c.max_marks) * 100));
    weightedSum += pct * c.weight_pct;
    weightTotal += c.weight_pct;
    enteredCount += 1;
  }
  const previewPct =
    enteredCount === 0
      ? null
      : weightTotal > 0
      ? Math.round((weightedSum / weightTotal) * 10) / 10
      : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const scores: Array<{ component_id: string; marks_obtained: number }> = [];
    for (const c of components) {
      if (!c.component_id) continue;
      const raw = inputs[c.component_id];
      if (raw === undefined || raw.trim() === "") continue;
      const val = Number(raw);
      if (Number.isNaN(val) || val < 0 || val > c.max_marks) {
        setError(`${c.name} score must be between 0 and ${c.max_marks}.`);
        return;
      }
      scores.push({ component_id: c.component_id, marks_obtained: val });
    }

    if (scores.length === 0) {
      setError("Enter at least one marking component score.");
      return;
    }

    setSaving(true);
    try {
      await submitEvaluationScores({
        student_id: studentId,
        subject_id: activeSub.subject_id,
        recorded_at: recordedAt,
        attendance_pct: attendancePct,
        scores,
      });
      await onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit evaluation scores.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white border border-stone-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-[#F7F5F0]">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              Submit Evaluation Scores
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Scores compute your weighted subject percentage and update the progress graph.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-200/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-stone-700 mb-1">Subject</label>
              <select
                value={activeSub.subject_id}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border border-stone-300 rounded-lg bg-white text-stone-900"
              >
                {subjects.map((sub) => (
                  <option key={sub.subject_id} value={sub.subject_id}>
                    {sub.code} · {sub.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Evaluation Date
              </label>
              <input
                type="date"
                value={recordedAt}
                onChange={(e) => setRecordedAt(e.target.value)}
                required
                className="w-full px-3 py-1.5 text-xs font-mono border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Attendance %
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={attendancePct}
                onChange={(e) => setAttendancePct(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-xs font-mono border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-800 uppercase tracking-wide">
                Marking Components
              </span>
              {previewPct !== null && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-sage-50 text-sage-800 border border-sage-200">
                  Weighted score: {previewPct}%
                </span>
              )}
            </div>

            {components.length === 0 ? (
              <p className="text-xs text-stone-500 py-3">
                No marking components configured for this subject yet.
              </p>
            ) : (
              <div className="space-y-2">
                {components.map((comp) => {
                  const cid = comp.component_id || comp.name;
                  return (
                    <div
                      key={cid}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-stone-200 bg-[#F7F5F0]"
                    >
                      <div>
                        <p className="text-xs font-medium text-stone-900">{comp.name}</p>
                        <p className="text-[11px] font-mono text-stone-500">
                          Weight {comp.weight_pct}% · Out of {comp.max_marks}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={comp.max_marks}
                          step="0.5"
                          placeholder="—"
                          value={inputs[cid] ?? ""}
                          onChange={(e) =>
                            setInputs((prev) => ({ ...prev, [cid]: e.target.value }))
                          }
                          className="w-24 px-2.5 py-1.5 text-xs font-mono border border-stone-300 rounded-lg bg-white text-right focus:outline-none focus:ring-2 focus:ring-sage-600"
                        />
                        <span className="text-xs font-mono text-stone-500">
                          /{comp.max_marks}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || components.length === 0}
              className="px-4 py-2 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save & Update Graph"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
