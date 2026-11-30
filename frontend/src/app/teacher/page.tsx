"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, SlidersHorizontal } from "lucide-react";
import { BellCurveChart } from "@/components/teacher/BellCurveChart";
import { FlagModal } from "@/components/teacher/FlagModal";
import { RlInspector } from "@/components/teacher/RlInspector";
import { StudentDiagnosticCard } from "@/components/teacher/StudentDiagnosticCard";
import { StudentRiskTable } from "@/components/teacher/StudentRiskTable";
import { fetchTeacherDashboard } from "@/lib/api";
import { clearUserSession, loadUserSession } from "@/lib/session";
import type { RosterStudent, TeacherDashboardData, User } from "@/types";

export default function TeacherPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [subjectId, setSubjectId] = useState<string>("SUB_CS301");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tailFilter, setTailFilter] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [flagTarget, setFlagTarget] = useState<RosterStudent | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async (subId: string) => {
    const res = await fetchTeacherDashboard(subId);
    setData(res);
    setSelectedId((prev) =>
      prev && res.roster.some((r) => r.student_id === prev)
        ? prev
        : res.roster[0]?.student_id ?? null
    );
  }, []);

  useEffect(() => {
    const sess = loadUserSession();
    if (!sess || sess.role !== "teacher") {
      router.replace("/");
      return;
    }
    setUser(sess);
    loadData(subjectId);
  }, [loadData, router, subjectId]);

  if (!data || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">
        Loading class analytics and bell curve...
      </div>
    );
  }

  const selectedStudent =
    data.roster.find((r) => r.student_id === selectedId) || data.roster[0] || null;

  return (
    <div className="min-h-screen bg-[#F6F8FA]">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">AegisLearn Faculty Command</h1>
            <p className="text-xs text-slate-500 font-mono">
              {user.name} · {data.cohort_summary.total} Students · Active:{" "}
              {data.active_subject.code}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {showInspector ? "Hide AI Diagnostics" : "Open AI Diagnostics"}
            </button>
            <button
              type="button"
              onClick={() => {
                clearUserSession();
                router.push("/");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {toast && (
          <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
            {toast}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {data.subjects.map((sub) => (
              <button
                key={sub.subject_id}
                type="button"
                onClick={() => setSubjectId(sub.subject_id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  sub.subject_id === data.active_subject.subject_id
                    ? "bg-cobalt-800 text-white border-cobalt-800"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span className="font-mono">{sub.code}</span> · {sub.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded bg-rose-50 text-rose-800 border border-rose-200">
              High Risk: {data.cohort_summary.high_risk}
            </span>
            <span className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200">
              Watchlist: {data.cohort_summary.watchlist}
            </span>
            <span className="px-2.5 py-1 rounded bg-teal-50 text-teal-800 border border-teal-200">
              Safe: {data.cohort_summary.safe}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <BellCurveChart
              bellCurve={data.bell_curve}
              subjectCode={data.active_subject.code}
              tailFilter={tailFilter}
              onToggleTailFilter={() => setTailFilter((v) => !v)}
              selectedStudentId={selectedId}
              onSelectStudent={setSelectedId}
            />
          </div>
          <StudentDiagnosticCard student={selectedStudent} onFlag={setFlagTarget} />
        </div>

        {showInspector && (
          <RlInspector
            key={`${selectedStudent?.student_id || "none"}-${data.active_subject.subject_id}`}
            student={selectedStudent}
            subjectId={data.active_subject.subject_id}
            subjectCode={data.active_subject.code}
            episodesTrained={data.rl_diagnostics.episodes_trained}
            alpha={data.rl_diagnostics.alpha}
            epsilon={data.rl_diagnostics.epsilon}
            actions={data.rl_diagnostics.actions}
            recentLogs={data.rl_diagnostics.recent_logs}
            onSimulated={() => loadData(data.active_subject.subject_id)}
          />
        )}

        <StudentRiskTable
          roster={data.roster}
          tailCutoff={data.bell_curve.tail_cutoff}
          tailFilter={tailFilter}
          selectedId={selectedId}
          onSelect={(s) => setSelectedId(s.student_id)}
          onFlag={(s) => setFlagTarget(s)}
        />
      </main>

      <FlagModal
        student={flagTarget}
        teacherId={user.user_id}
        subject={data.active_subject}
        actions={data.rl_diagnostics.actions}
        onClose={() => setFlagTarget(null)}
        onDispatched={async () => {
          setToast(`Priority inbox alert dispatched for ${flagTarget?.name}.`);
          await loadData(data.active_subject.subject_id);
        }}
      />
    </div>
  );
}
