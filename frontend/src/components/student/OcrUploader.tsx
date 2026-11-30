"use client";

import { useState } from "react";
import { CheckCircle2, FileUp, ScanLine } from "lucide-react";
import { OcrStagingEditor } from "@/components/student/OcrStagingEditor";
import { confirmGradeEntries, parseGradeScreenshot } from "@/lib/api";
import type { OcrEntry, OcrStagingResponse } from "@/types";

export function OcrUploader({
  studentId,
  onSynced,
}: {
  studentId: string;
  onSynced: () => Promise<void>;
}) {
  const [staging, setStaging] = useState<OcrStagingResponse | null>(null);
  const [entries, setEntries] = useState<OcrEntry[]>([]);
  const [studyHours, setStudyHours] = useState(7.5);
  const [assignPct, setAssignPct] = useState(82);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await parseGradeScreenshot(studentId, file);
      setStaging(res);
      setEntries(res.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR parsing failed.");
    } finally {
      setBusy(false);
    }
  }

  function updateField(idx: number, field: "marks" | "attendance", val: number) {
    setEntries((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  }

  async function handleConfirm() {
    if (!staging) return;
    setBusy(true);
    setError(null);
    try {
      const res = await confirmGradeEntries({
        staging_id: staging.staging_id,
        student_id: studentId,
        entries,
        weekly_study_hours: studyHours,
        assignment_completion: assignPct,
      });
      setStatus(`Synced ${res.synced_records} record(s). Risk & RL re-evaluated.`);
      setStaging(null);
      setEntries([]);
      await onSynced();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm grades.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <ScanLine className="w-4 h-4 text-cobalt-800" />
          <h3 className="text-sm font-semibold text-slate-900">
            Grade Screenshot Verification Gate
          </h3>
        </div>
        <span className="text-xs font-mono text-slate-500">OCR Staging</span>
      </div>

      <p className="text-xs text-slate-600 mb-3">
        Upload a portal grade-card PNG/JPG. Extracted marks stay provisional until you confirm.
      </p>

      <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-medium text-slate-700 transition-colors">
        <FileUp className="w-4 h-4 text-cobalt-800" />
        <span>{busy ? "Extracting grades..." : "Upload grade-card screenshot"}</span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          disabled={busy}
          className="hidden"
        />
      </label>

      {error && (
        <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
          {error}
        </p>
      )}
      {status && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-md px-3 py-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{status}</span>
        </p>
      )}

      {staging && entries.length > 0 && (
        <OcrStagingEditor
          staging={staging}
          entries={entries}
          studyHours={studyHours}
          assignPct={assignPct}
          busy={busy}
          onUpdateField={updateField}
          onStudyHoursChange={setStudyHours}
          onAssignPctChange={setAssignPct}
          onConfirm={handleConfirm}
          onDiscard={() => {
            setStaging(null);
            setEntries([]);
          }}
        />
      )}
    </section>
  );
}
