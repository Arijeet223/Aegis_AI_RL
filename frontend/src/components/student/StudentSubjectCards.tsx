"use client";

import { RiskBadge } from "@/components/RiskBadge";
import type { SubjectCard } from "@/types";

export function StudentSubjectCards({
  subjects,
  onSelectSubject,
}: {
  subjects: SubjectCard[];
  onSelectSubject: (subjectId: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {subjects.map((sub) => (
        <div
          key={sub.subject_id}
          onClick={() => onSelectSubject(sub.subject_id)}
          className="bg-white border border-slate-200 hover:border-cobalt-700 rounded-xl p-4 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-cobalt-800">{sub.code}</span>
            <RiskBadge tier={sub.risk.risk_tier} pct={sub.risk.risk_pct} />
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-900 line-clamp-1">{sub.name}</p>
          <div className="mt-3 flex items-baseline justify-between font-mono">
            <span className="text-xl font-bold tabular-nums text-slate-900">
              {sub.latest_marks}%
            </span>
            <span
              className={`text-xs ${
                sub.risk.trend_4wk >= 0 ? "text-teal-700" : "text-rose-700"
              }`}
            >
              {sub.risk.trend_4wk >= 0 ? `+${sub.risk.trend_4wk}` : sub.risk.trend_4wk} pts/4wk
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 font-mono">
            Att {sub.attendance_pct}% · Quiz {sub.quiz_avg}%
          </p>
        </div>
      ))}
    </div>
  );
}
