"use client";

import type { OcrEntry, OcrStagingResponse } from "@/types";

export function OcrStagingEditor({
  staging,
  entries,
  studyHours,
  assignPct,
  busy,
  onUpdateField,
  onStudyHoursChange,
  onAssignPctChange,
  onConfirm,
  onDiscard,
}: {
  staging: OcrStagingResponse;
  entries: OcrEntry[];
  studyHours: number;
  assignPct: number;
  busy: boolean;
  onUpdateField: (idx: number, field: "marks" | "attendance", val: number) => void;
  onStudyHoursChange: (val: number) => void;
  onAssignPctChange: (val: number) => void;
  onConfirm: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
      <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
        <span>Mode: {staging.parser_mode}</span>
        <span>Confidence: {Math.round(staging.confidence_score * 100)}%</span>
      </div>

      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {entries.map((entry, idx) => (
          <div
            key={`${entry.subject_code}-${idx}`}
            className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-slate-800">
                {entry.subject_code} · {entry.subject_name}
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono ${
                  entry.confidence >= 0.8
                    ? "bg-teal-50 text-teal-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {Math.round(entry.confidence * 100)}% conf
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="block">
                <span className="text-slate-500">Marks (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={entry.marks}
                  onChange={(e) => onUpdateField(idx, "marks", Number(e.target.value))}
                  className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono"
                />
              </label>
              <label className="block">
                <span className="text-slate-500">Attendance (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={entry.attendance}
                  onChange={(e) => onUpdateField(idx, "attendance", Number(e.target.value))}
                  className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono"
                />
              </label>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <label className="block">
          <span className="text-slate-500">Weekly study hrs</span>
          <input
            type="number"
            min={0}
            max={60}
            step="0.5"
            value={studyHours}
            onChange={(e) => onStudyHoursChange(Number(e.target.value))}
            className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded font-mono"
          />
        </label>
        <label className="block">
          <span className="text-slate-500">Assignments (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            value={assignPct}
            onChange={(e) => onAssignPctChange(Number(e.target.value))}
            className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded font-mono"
          />
        </label>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="flex-1 py-2 px-3 rounded-lg bg-cobalt-800 hover:bg-cobalt-900 text-white text-xs font-medium disabled:opacity-60"
        >
          Confirm &amp; Sync
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="py-2 px-3 rounded-lg border border-slate-300 text-xs text-slate-700 hover:bg-slate-50"
        >
          Discard
        </button>
      </div>
    </div>
  );
}
