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
  CS301: "#B9382C",
  CS302: "#B45309",
  CS303: "#2E5A4C",
  CS304: "#6D4C3D",
  CS305: "#4D7C0F",
};

export function TemporalChart({
  series,
  subjects,
  selectedCode,
  onSelectCode,
  onOpenSubmitScores,
}: {
  series: Array<Record<string, string | number>>;
  subjects: SubjectCard[];
  selectedCode: string | null;
  onSelectCode: (code: string | null) => void;
  onOpenSubmitScores?: () => void;
}) {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  function toggleSubject(code: string) {
    setHidden((prev) => ({ ...prev, [code]: !prev[code] }));
    onSelectCode(selectedCode === code ? null : code);
  }

  return (
    <section className="bg-white border border-stone-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            8-Week Score Trajectory (2 Months Ago vs Today)
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Shaded region marks the Safe Zone (65%+). Click a course chip to toggle.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenSubmitScores && (
            <button
              type="button"
              onClick={onOpenSubmitScores}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-sage-700 hover:bg-sage-800 text-white mr-1"
            >
              + Submit Scores
            </button>
          )}
          {subjects.map((sub) => {
            const isOff = hidden[sub.code];
            return (
              <button
                key={sub.subject_id}
                type="button"
                onClick={() => toggleSubject(sub.code)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors ${
                  isOff
                    ? "bg-stone-50 text-stone-400 border-stone-200"
                    : "bg-white text-stone-800 border-stone-300 hover:border-stone-400"
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-full mr-1.5"
                  style={{ backgroundColor: SUBJECT_COLORS[sub.code] || "#2E5A4C" }}
                />
                {sub.code}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-72 w-full">
        {series.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-stone-200 rounded-lg bg-[#F7F5F0] px-4">
            <p className="text-sm font-medium text-stone-700">No evaluation scores recorded yet</p>
            <p className="text-xs text-stone-500 mt-1">
              Submit your marking component scores to plot your subject progress graph.
            </p>
          </div>
        ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: "#78716C" }}
              tickFormatter={(v: string) => v.slice(5)}
            />
            <YAxis domain={[20, 100]} tick={{ fontSize: 11, fill: "#78716C" }} />
            <Tooltip
              contentStyle={{
                fontSize: "12px",
                borderRadius: "8px",
                border: "1px solid #E7E5E4",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <ReferenceArea
              y1={65}
              y2={100}
              fill="#2E5A4C"
              fillOpacity={0.07}
              label={{ value: "Safe Zone (65%+)", position: "insideTopRight", fontSize: 11, fill: "#2E5A4C" }}
            />
            {subjects.map((sub) =>
              hidden[sub.code] ? null : (
                <Line
                  key={sub.code}
                  type="monotone"
                  dataKey={sub.code}
                  name={`${sub.code} ${sub.name.split(" ")[0]}`}
                  stroke={SUBJECT_COLORS[sub.code] || "#2E5A4C"}
                  strokeWidth={selectedCode === sub.code ? 3 : 2}
                  connectNulls
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              )
            )}
          </LineChart>
        </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
