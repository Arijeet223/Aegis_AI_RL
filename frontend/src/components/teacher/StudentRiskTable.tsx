"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Flag, Search } from "lucide-react";
import { RiskBadge } from "@/components/RiskBadge";
import type { RiskTier, RosterStudent } from "@/types";

export function StudentRiskTable({
  roster,
  tailCutoff,
  tailFilter,
  selectedId,
  onSelect,
  onFlag,
}: {
  roster: RosterStudent[];
  tailCutoff: number;
  tailFilter: boolean;
  selectedId: string | null;
  onSelect: (stu: RosterStudent) => void;
  onFlag: (stu: RosterStudent) => void;
}) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | RiskTier>("ALL");
  const [sortBy, setSortBy] = useState<"risk" | "marks" | "attendance">("risk");

  const rows = useMemo(() => {
    return roster
      .filter((r) => {
        if (tailFilter && r.marks > tailCutoff && r.risk_tier !== "High Risk") return false;
        if (tierFilter !== "ALL" && r.risk_tier !== tierFilter) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return r.name.toLowerCase().includes(q) || r.roll_no.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "marks") return a.marks - b.marks;
        if (sortBy === "attendance") return a.attendance_pct - b.attendance_pct;
        return b.risk_prob - a.risk_prob;
      });
  }, [roster, tailFilter, tailCutoff, tierFilter, query, sortBy]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-semibold text-slate-900">
          Student Roster & Risk Matrix ({rows.length})
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or roll..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-44"
            />
          </div>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as "ALL" | RiskTier)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Tiers</option>
            <option value="High Risk">High Risk</option>
            <option value="Watchlist">Watchlist</option>
            <option value="Safe">Safe</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "risk" | "marks" | "attendance")}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="risk">Sort: Highest Risk</option>
            <option value="marks">Sort: Lowest Marks</option>
            <option value="attendance">Sort: Lowest Attendance</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3 font-semibold">Student</th>
              <th className="py-2.5 px-3 font-semibold">Marks</th>
              <th className="py-2.5 px-3 font-semibold">4-Wk Trend</th>
              <th className="py-2.5 px-3 font-semibold">Attendance</th>
              <th className="py-2.5 px-3 font-semibold">RF Risk</th>
              <th className="py-2.5 px-3 font-semibold">RL Suggested Action</th>
              <th className="py-2.5 px-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((stu) => {
              const selected = stu.student_id === selectedId;
              return (
                <tr
                  key={stu.student_id}
                  onClick={() => onSelect(stu)}
                  className={`cursor-pointer transition-colors ${
                    selected ? "bg-cobalt-50/60" : "hover:bg-slate-50"
                  }`}
                >
                  <td className="py-2.5 px-3">
                    <p className="font-medium text-slate-900">{stu.name}</p>
                    <p className="text-[11px] font-mono text-slate-500">{stu.roll_no}</p>
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold tabular-nums">
                    {stu.marks}%
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    <span
                      className={`inline-flex items-center gap-0.5 ${
                        stu.trend_4wk >= 0 ? "text-teal-700" : "text-rose-700"
                      }`}
                    >
                      {stu.trend_4wk >= 0 ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {stu.trend_4wk >= 0 ? `+${stu.trend_4wk}` : stu.trend_4wk}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">{stu.attendance_pct}%</td>
                  <td className="py-2.5 px-3">
                    <RiskBadge tier={stu.risk_tier} pct={stu.risk_pct} />
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {stu.rl_recommendation.short_label}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFlag(stu);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-medium"
                    >
                      <Flag className="w-3 h-3" />
                      Flag
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
