"use client";

import { Flag } from "lucide-react";
import { RiskBadge } from "@/components/RiskBadge";
import type { RosterStudent } from "@/types";

export function StudentDiagnosticCard({
  student,
  onFlag,
}: {
  student: RosterStudent | null;
  onFlag: (stu: RosterStudent) => void;
}) {
  return (
    <aside className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between">
      {student ? (
        <div className="space-y-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">{student.name}</h3>
              <p className="font-mono text-stone-500">{student.roll_no}</p>
            </div>
            <RiskBadge tier={student.risk_tier} pct={student.risk_pct} />
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono bg-[#F7F5F0] p-2.5 rounded-lg border border-stone-200">
            <div>
              <span className="text-stone-500 block">Marks</span>
              <span className="font-semibold text-stone-900">{student.marks}%</span>
            </div>
            <div>
              <span className="text-stone-500 block">Att</span>
              <span className="font-semibold text-stone-900">{student.attendance_pct}%</span>
            </div>
            <div>
              <span className="text-stone-500 block">Quiz</span>
              <span className="font-semibold text-stone-900">{student.quiz_avg}%</span>
            </div>
          </div>

          <div>
            <p className="font-semibold text-stone-700 mb-1">Random Forest Drivers</p>
            <ul className="space-y-1 text-stone-600 list-disc pl-4">
              {student.top_drivers.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-lg bg-sage-50/70 border border-sage-200">
            <p className="font-semibold text-sage-900">
              RL Policy: {student.rl_recommendation.action_label}
            </p>
            <p className="text-stone-600 mt-1">{student.rl_recommendation.description}</p>
          </div>
        </div>
      ) : (
        <p className="text-xs text-stone-500">Select a student to inspect.</p>
      )}

      {student && (
        <button
          type="button"
          onClick={() => onFlag(student)}
          className="mt-4 w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
        >
          <Flag className="w-3.5 h-3.5" />
          Flag Student &amp; Send Action Card
        </button>
      )}
    </aside>
  );
}
