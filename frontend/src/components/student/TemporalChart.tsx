"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SubjectCard } from "@/types";

const SUBJECT_COLORS: Record<string, string> = {
  CS301: "#DC2626",
  CS302: "#D97706",
  CS303: "#0D9488",
  CS304: "#1E3A8A",
  CS305: "#6366F1",
};

export function TemporalChart({
  series,
  subjects,
  selectedCode,
  onSelectCode,
}: {
  series: Array<Record<string, string | number>>;
  subjects: SubjectCard[];
  selectedCode: string | null;
  onSelectCode: (code: string | null) => void;
}) {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  function toggleSubject(code: string) {
    setHidden((prev) => ({ ...prev, [code]: !prev[code] }));
    onSelectCode(selectedCode === code ? null : code);
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            8-Week Score Trajectory (2 Months Ago vs Today)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Shaded region marks the Safe Zone (65%+). Click a course chip to toggle.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((sub) => {
            const isOff = hidden[sub.code];
            return (
              <button
                key={sub.subject_id}
                type="button"
                onClick={() => toggleSubject(sub.code)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors ${
                  isOff
                    ? "bg-slate-50 text-slate-400 border-slate-200"
                    : "bg-white text-slate-800 border-slate-300 hover:border-slate-400"
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-full mr-1.5"
                  style={{ backgroundColor: SUBJECT_COLORS[sub.code] || "#1E3A8A" }}
                />
                {sub.code}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: "#64748B" }}
              tickFormatter={(v: string) => v.slice(5)}
            />
            <YAxis domain={[20, 100]} tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip
              contentStyle={{
                fontSize: "12px",
                borderRadius: "8px",
                border: "1px solid #E2E8F0",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <ReferenceArea
              y1={65}
              y2={100}
              fill="#0D9488"
              fillOpacity={0.08}
              label={{ value: "Safe Zone (65%+)", position: "insideTopRight", fontSize: 11, fill: "#0F766E" }}
            />
            {subjects.map((sub) =>
              hidden[sub.code] ? null : (
                <Line
                  key={sub.code}
                  type="monotone"
                  dataKey={sub.code}
                  name={`${sub.code} ${sub.name.split(" ")[0]}`}
                  stroke={SUBJECT_COLORS[sub.code] || "#1E3A8A"}
                  strokeWidth={selectedCode === sub.code ? 3 : 2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              )
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
