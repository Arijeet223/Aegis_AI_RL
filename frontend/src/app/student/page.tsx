"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldAlert, Sparkles } from "lucide-react";
import { InboxPanel } from "@/components/student/InboxPanel";
import { OcrUploader } from "@/components/student/OcrUploader";
import { QuizModal } from "@/components/student/QuizModal";
import { RagTutorPanel } from "@/components/student/RagTutorPanel";
import { StudentSubjectCards } from "@/components/student/StudentSubjectCards";
import { TemporalChart } from "@/components/student/TemporalChart";
import { fetchStudentDashboard } from "@/lib/api";
import { clearUserSession, loadUserSession } from "@/lib/session";
import type { StudentDashboardData } from "@/types";

export default function StudentPage() {
  const router = useRouter();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [studySubjectId, setStudySubjectId] = useState("SUB_CS301");
  const [quizOpen, setQuizOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (studentId: string) => {
    try {
      const res = await fetchStudentDashboard(studentId);
      setData(res);
      if (res.priority_banner) {
        setStudySubjectId((prev) => prev || res.priority_banner!.subject_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    }
  }, []);

  useEffect(() => {
    const user = loadUserSession();
    if (!user || user.role !== "student") {
      router.replace("/");
      return;
    }
    loadData(user.user_id);
  }, [loadData, router]);

  function openStudyRoom(subjectId: string) {
    setStudySubjectId(subjectId);
    document.getElementById("ai-study-room")?.scrollIntoView({ behavior: "smooth" });
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-4">
          {error}
        </p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">
        Loading student telemetry...
      </div>
    );
  }

  const banner = data.priority_banner;
  const activeStudySub =
    data.subjects.find((s) => s.subject_id === studySubjectId) || data.subjects[0];

  return (
    <div className="min-h-screen bg-[#F6F8FA]">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">AegisLearn Student Portal</h1>
            <p className="text-xs text-slate-500 font-mono">
              {data.student.name} · {data.student.roll_no} · Semester {data.student.semester}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-slate-100 text-slate-700">
              {data.unread_count} unread alerts
            </span>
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
        {banner && (
          <section className="bg-slate-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-amber-300">
                <ShieldAlert className="w-4 h-4" />
                <span>
                  RL Priority Recommendation · {banner.code} ({banner.risk.risk_tier}{" "}
                  {banner.risk.risk_pct}%)
                </span>
              </div>
              <p className="text-base font-semibold">
                {banner.rl_recommendation.action_label} —{" "}
                <span className="text-teal-300">{banner.rl_recommendation.expected_lift}</span>
              </p>
              <p className="text-xs text-slate-300">
                Driven by: {banner.risk.top_drivers.join(" · ")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openStudyRoom(banner.subject_id)}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
              >
                Open {banner.code} Study Room
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudySubjectId(banner.subject_id);
                  setQuizOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Start Recommended Quiz
              </button>
            </div>
          </section>
        )}

        <StudentSubjectCards subjects={data.subjects} onSelectSubject={openStudyRoom} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <TemporalChart
              series={data.temporal_series}
              subjects={data.subjects}
              selectedCode={selectedCode}
              onSelectCode={setSelectedCode}
            />
          </div>
          <div className="lg:col-span-5 space-y-6">
            <InboxPanel
              messages={data.inbox}
              onRefresh={() => loadData(data.student.user_id)}
              onOpenStudySubject={openStudyRoom}
            />
            <OcrUploader
              studentId={data.student.user_id}
              onSynced={() => loadData(data.student.user_id)}
            />
          </div>
        </div>

        <RagTutorPanel
          studentId={data.student.user_id}
          subjects={data.subjects}
          activeSubjectId={studySubjectId}
          onSubjectChange={setStudySubjectId}
          materials={data.study_materials}
          onMaterialsChange={() => loadData(data.student.user_id)}
          onOpenQuiz={() => setQuizOpen(true)}
        />
      </main>

      {activeStudySub && (
        <QuizModal
          open={quizOpen}
          studentId={data.student.user_id}
          subjectId={activeStudySub.subject_id}
          subjectLabel={`${activeStudySub.code} · ${activeStudySub.name}`}
          onClose={() => setQuizOpen(false)}
          onSubmitted={() => loadData(data.student.user_id)}
        />
      )}
    </div>
  );
}
