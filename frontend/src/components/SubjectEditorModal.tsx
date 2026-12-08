"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { createSubject, updateSubject } from "@/lib/api";
import type { MarkingComponent, SubjectInfo } from "@/types";

const DEFAULT_COMPONENTS: MarkingComponent[] = [
  { name: "Midterm", weight_pct: 30, max_marks: 100 },
  { name: "Endterm", weight_pct: 40, max_marks: 100 },
  { name: "Quizzes", weight_pct: 15, max_marks: 100 },
  { name: "Assignments", weight_pct: 15, max_marks: 100 },
];

export function SubjectEditorModal({
  open,
  subject,
  teacherId = "T001",
  onClose,
  onSaved,
}: {
  open: boolean;
  subject: SubjectInfo | null;
  teacherId?: string;
  onClose: () => void;
  onSaved: (saved: SubjectInfo) => void;
}) {
  const isEdit = Boolean(subject);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [components, setComponents] = useState<MarkingComponent[]>(DEFAULT_COMPONENTS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (subject) {
      setCode(subject.code);
      setName(subject.name);
      setComponents(
        subject.marking_components && subject.marking_components.length > 0
          ? subject.marking_components.map((c) => ({ ...c }))
          : DEFAULT_COMPONENTS.map((c) => ({ ...c }))
      );
    } else {
      setCode("");
      setName("");
      setComponents(DEFAULT_COMPONENTS.map((c) => ({ ...c })));
    }
  }, [open, subject]);

  if (!open) return null;

  const totalWeight = components.reduce((sum, c) => sum + (Number(c.weight_pct) || 0), 0);

  function updateRow(idx: number, patch: Partial<MarkingComponent>) {
    setComponents((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setComponents((prev) => [...prev, { name: "", weight_pct: 10, max_marks: 100 }]);
  }

  function removeRow(idx: number) {
    setComponents((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanCode || !cleanName) {
      setError("Subject code and name are required.");
      return;
    }

    const cleanedComponents = components
      .map((c) => ({
        ...c,
        name: c.name.trim(),
        weight_pct: Number(c.weight_pct) || 0,
        max_marks: Number(c.max_marks) || 100,
      }))
      .filter((c) => c.name.length > 0);

    if (cleanedComponents.length === 0) {
      setError("Add at least one marking component.");
      return;
    }

    setSaving(true);
    try {
      const res = isEdit && subject
        ? await updateSubject(subject.subject_id, {
            code: cleanCode,
            name: cleanName,
            components: cleanedComponents,
          })
        : await createSubject({
            code: cleanCode,
            name: cleanName,
            teacher_id: teacherId,
            components: cleanedComponents,
          });
      onSaved(res.subject);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save subject.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white border border-stone-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-[#F7F5F0]">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              {isEdit ? `Edit ${subject?.code} & Marking Components` : "Add New Subject"}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Configure subject details and grading weightage components.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-200/60"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Subject Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CS306"
                required
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-stone-300 rounded-lg bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Subject Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cloud Computing & Distributed Systems"
                required
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-stone-800 uppercase tracking-wide">
                Marking Components
              </label>
              <span
                className={`text-xs font-mono px-2 py-0.5 rounded border ${
                  Math.abs(totalWeight - 100) < 0.01
                    ? "bg-sage-50 text-sage-800 border-sage-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                Total weight: {totalWeight}%
              </span>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-stone-500 px-1">
                <span className="col-span-6">Component Name</span>
                <span className="col-span-2">Weight %</span>
                <span className="col-span-3">Max Marks</span>
                <span className="col-span-1" />
              </div>

              {components.map((comp, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={comp.name}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                    placeholder="e.g. Lab Exam"
                    className="col-span-6 px-2.5 py-1.5 text-sm border border-stone-300 rounded-lg bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={comp.weight_pct}
                    onChange={(e) => updateRow(idx, { weight_pct: Number(e.target.value) })}
                    className="col-span-2 px-2 py-1.5 text-sm font-mono border border-stone-300 rounded-lg bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    step="1"
                    value={comp.max_marks}
                    onChange={(e) => updateRow(idx, { max_marks: Number(e.target.value) })}
                    className="col-span-3 px-2 py-1.5 text-sm font-mono border border-stone-300 rounded-lg bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    disabled={components.length <= 1}
                    className="col-span-1 p-1.5 rounded-lg text-stone-400 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-30"
                    title="Remove component"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addRow}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Component
            </button>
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
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Subject"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
