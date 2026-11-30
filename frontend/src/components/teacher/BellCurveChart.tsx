"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BellCurveData } from "@/types";

export function BellCurveChart({
  bellCurve,
  subjectCode,
  tailFilter,
  onToggleTailFilter,
  selectedStudentId,
  onSelectStudent,
}: {
  bellCurve: BellCurveData;
  subjectCode: string;
  tailFilter: boolean;
  onToggleTailFilter: () => void;
  selectedStudentId: string | null;
  onSelectStudent: (studentId: string) => void;
}) {
  const lowerTailStudents = bellCurve.markers.filter(
    (m) => m.score <= bellCurve.tail_cutoff || m.risk_tier === "High Risk"
  );

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Class Score Distribution ({subjectCode})
          </h2>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            μ = {bellCurve.mean}% · σ = {bellCurve.std} · Lower-Tail Cutoff (μ − 1.5σ) ={" "}
            {bellCurve.tail_cutoff}%
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTailFilter}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            tailFilter
              ? "bg-rose-600 text-white border-rose-600"
              : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
          }`}
        >
          {tailFilter
            ? "Showing Lower Tail (μ − 1.5σ)"
            : `Filter Lower Tail (${lowerTailStudents.length})`}
        </button>
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={bellCurve.curve} margin={{ top: 12, right: 16, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis
              dataKey="score"
              tick={{ fontSize: 11, fill: "#64748B" }}
              tickFormatter={(v) => `${v}%`}
            />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip
              formatter={(val: number) => [`${val.toFixed(2)}`, "Density"]}
              labelFormatter={(lbl) => `Score: ${lbl}%`}
            />
            <ReferenceArea
              x1={10}
              x2={Math.max(12, Math.round(bellCurve.tail_cutoff))}
              fill="#DC2626"
              fillOpacity={0.1}
            />
            <ReferenceLine
              x={Math.round(bellCurve.mean)}
              stroke="#1E3A8A"
              strokeDasharray="4 4"
              label={{ value: `μ ${bellCurve.mean}%`, position: "top", fontSize: 11, fill: "#1E3A8A" }}
            />
            <ReferenceLine
              x={Math.round(bellCurve.tail_cutoff)}
              stroke="#DC2626"
              strokeDasharray="3 3"
              label={{ value: "μ−1.5σ", position: "insideTopLeft", fontSize: 11, fill: "#DC2626" }}
            />
            <Area
              type="monotone"
              dataKey="density"
              stroke="#1E3A8A"
              strokeWidth={2}
              fill="#1E3A8A"
              fillOpacity={0.14}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3">
        <p className="text-xs text-slate-600 mb-2">
          Click a student marker in the lower tail or watchlist to inspect diagnostics:
        </p>
        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
          {bellCurve.markers
            .slice()
            .sort((a, b) => a.score - b.score)
            .slice(0, 18)
            .map((m) => {
              const selected = selectedStudentId === m.student_id;
              const pillStyle =
                m.risk_tier === "High Risk"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : m.risk_tier === "Watchlist"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-50 text-slate-700";
              return (
                <button
                  key={m.student_id}
                  type="button"
                  onClick={() => onSelectStudent(m.student_id)}
                  className={`px-2 py-1 rounded text-[11px] font-mono border transition-all ${pillStyle} ${
                    selected ? "ring-2 ring-cobalt-700" : ""
                  }`}
                >
                  {m.name.split(" ")[0]} ({m.score}%)
                </button>
              );
            })}
        </div>
      </div>
    </section>
  );
}
