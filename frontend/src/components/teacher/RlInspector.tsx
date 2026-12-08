"use client";

import { useState } from "react";
import { Cpu, Play } from "lucide-react";
import { simulateRlOutcome } from "@/lib/api";
import type { RlActionMeta, RlLogEntry, RlSimulationResult, RosterStudent } from "@/types";

export function RlInspector({
  student,
  subjectId,
  subjectCode,
  episodesTrained,
  alpha,
  epsilon,
  actions,
  recentLogs,
  onSimulated,
}: {
  student: RosterStudent | null;
  subjectId: string;
  subjectCode: string;
  episodesTrained: number;
  alpha: number;
  epsilon: number;
  actions: RlActionMeta[];
  recentLogs: RlLogEntry[];
  onSimulated: () => Promise<void>;
}) {
  const [gamma, setGamma] = useState(0.9);
  const [compliance, setCompliance] = useState<"high" | "medium" | "low">("high");
  const [actionId, setActionId] = useState<number>(student?.rl_recommendation.action_id ?? 1);
  const [simResult, setSimResult] = useState<RlSimulationResult | null>(null);
  const [running, setRunning] = useState(false);

  async function handleSimulate() {
    if (!student) return;
    setRunning(true);
    try {
      const res = await simulateRlOutcome({
        student_id: student.student_id,
        subject_id: subjectId,
        action_taken: actionId,
        gamma,
        compliance,
      });
      setSimResult(res);
      await onSimulated();
    } finally {
      setRunning(false);
    }
  }

  const activeQ = simResult ? simResult.q_after : student?.rl_recommendation.q_values || [0, 0, 0, 0];
  const activeProbs = simResult
    ? simResult.action_probabilities
    : student?.rl_recommendation.action_probabilities || [0.25, 0.25, 0.25, 0.25];

  return (
    <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-sage-700" />
          <h3 className="text-sm font-semibold text-stone-900">
            Intervention Diagnostics &amp; +2 Weeks RL Outcome Simulator
          </h3>
        </div>
        <span className="text-xs font-mono text-stone-500">
          {episodesTrained.toLocaleString()} pre-trained episodes · α={alpha} · ε={epsilon}
        </span>
      </div>

      {student ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3 text-xs">
            <p className="text-stone-600">
              Testing policy for{" "}
              <span className="font-semibold text-stone-900">{student.name}</span> ({subjectCode}
              , current marks {student.marks}%).
            </p>

            <label className="block">
              <span className="font-medium text-stone-700">Intervention Action</span>
              <select
                value={actionId}
                onChange={(e) => setActionId(Number(e.target.value))}
                className="mt-1 w-full px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white"
              >
                {actions.map((a) => (
                  <option key={a.id} value={a.id}>
                    A{a.id}: {a.short_label} (cost {a.cost})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <div className="flex justify-between">
                <span className="font-medium text-stone-700">Discount Factor (γ)</span>
                <span className="font-mono font-semibold text-sage-800">{gamma.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.99}
                step={0.01}
                value={gamma}
                onChange={(e) => setGamma(Number(e.target.value))}
                className="w-full mt-1 accent-sage-700"
              />
            </label>

            <label className="block">
              <span className="font-medium text-stone-700">Student Compliance</span>
              <select
                value={compliance}
                onChange={(e) => setCompliance(e.target.value as "high" | "medium" | "low")}
                className="mt-1 w-full px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white"
              >
                <option value="high">High compliance (full follow-through)</option>
                <option value="medium">Medium compliance (partial)</option>
                <option value="low">Low compliance (minimal)</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleSimulate}
              disabled={running}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-sage-700 hover:bg-sage-800 text-white font-medium disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              {running ? "Updating Q-table..." : "Simulate +2 Weeks Outcome"}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
              {actions.map((a, idx) => (
                <div
                  key={a.id}
                  className={`p-2.5 rounded-lg border ${
                    idx === student.rl_recommendation.action_id
                      ? "border-sage-600 bg-sage-50/70"
                      : "border-stone-200 bg-[#F7F5F0]"
                  }`}
                >
                  <p className="text-[11px] text-stone-500">A{a.id} · {a.short_label}</p>
                  <p className="text-sm font-bold text-stone-900 mt-1">
                    Q={activeQ[idx]?.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-stone-600">
                    p={(activeProbs[idx] * 100).toFixed(1)}%
                  </p>
                </div>
              ))}
            </div>

            {simResult && (
              <div className="p-3 rounded-lg border border-sage-200 bg-sage-50/70 space-y-1">
                <p className="font-semibold text-sage-900">
                  Bellman Update Complete (γ={simResult.gamma}): {simResult.baseline_marks}% →{" "}
                  {simResult.followup_marks}% | Reward R = {simResult.reward}
                </p>
                <p className="font-mono text-[11px] text-sage-800">
                  Q_before: [{simResult.q_before.join(", ")}] → Q_after: [
                  {simResult.q_after.join(", ")}]
                </p>
              </div>
            )}

            {recentLogs.length > 0 && (
              <div className="border-t border-stone-200 pt-2">
                <p className="font-medium text-stone-700 mb-1.5">Recent Logged Interventions</p>
                <div className="space-y-1 max-h-24 overflow-y-auto font-mono text-[11px] text-stone-600">
                  {recentLogs.slice(0, 4).map((log) => (
                    <div key={log.intervention_id} className="flex justify-between gap-2">
                      <span>
                        {log.student_name} ({log.subject_code}) · {log.action_label}
                      </span>
                      <span>
                        {log.status}
                        {log.reward !== null ? ` · R=${log.reward}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500">Select a student from the bell curve or table.</p>
      )}
    </section>
  );
}
