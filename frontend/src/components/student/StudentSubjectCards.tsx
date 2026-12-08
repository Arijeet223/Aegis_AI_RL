"use client";

import { ClipboardCheck, SlidersHorizontal } from "lucide-react";
import { RiskBadge } from "@/components/RiskBadge";
import type { SubjectCard } from "@/types";

export function StudentSubjectCards({
  subjects,
  onSelectSubject,
  onEditSubject,
  onSubmitScores,
}: {
  subjects: SubjectCard[];
  onSelectSubject: (subjectId: string) => void;
  onEditSubject: (subject: SubjectCard) => void;
  onSubmitScores: (subjectId: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {subjects.map((sub) => (
        <div
          key={sub.subject_id}
          onClick={() => onSelectSubject(sub.subject_id)}
          className="bg-white border border-stone-200 hover:border-sage-600 rounded-xl p-4 cursor-pointer transition-colors flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-sage-800">{sub.code}</span>
              <RiskBadge tier={sub.risk.risk_tier} pct={sub.risk.risk_pct} />
            </div>
            <p className="mt-1.5 text-xs font-medium text-stone-900 line-clamp-1">{sub.name}</p>
            <div className="mt-3 flex items-baseline justify-between font-mono">
              <span className="text-xl font-bold tabular-nums text-stone-900">
                {sub.latest_marks}%
              </span>
              <span
                className={`text-xs ${
                  sub.risk.trend_4wk >= 0 ? "text-sage-700" : "text-rose-700"
                }`}
              >
                {sub.risk.trend_4wk >= 0 ? `+${sub.risk.trend_4wk}` : sub.risk.trend_4wk} pts/4wk
              </span>
            </div>
            <p className="mt-1 text-[11px] text-stone-500 font-mono">
              Att {sub.attendance_pct}% · Quiz {sub.quiz_avg}%
            </p>
          </div>

          <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSubmitScores(sub.subject_id);
              }}
              className="inline-flex items-center gap-1 text-sage-800 hover:text-sage-900 font-medium"
            >
              <ClipboardCheck className="w-3 h-3" />
              Scores
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditSubject(sub);
              }}
              className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-900 font-medium"
            >
              <SlidersHorizontal className="w-3 h-3" />
              Marking ({sub.marking_components?.length ?? 0})
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
