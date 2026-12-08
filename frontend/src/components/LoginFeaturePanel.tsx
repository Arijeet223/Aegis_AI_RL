import { BookOpenCheck, Cpu, ShieldCheck } from "lucide-react";

export function LoginFeaturePanel({
  health,
}: {
  health: {
    ollama_online: boolean;
    rf_trained: boolean;
    rl_episodes: number;
  } | null;
}) {
  return (
    <section className="lg:col-span-7 p-8 lg:p-10 bg-[#EFECE4] text-stone-900 border-b lg:border-b-0 lg:border-r border-stone-200 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2 text-sage-800">
          <ShieldCheck className="w-5 h-5 text-sage-700" />
          <span className="font-mono text-xs font-semibold tracking-wide uppercase">
            AegisLearn Academic Workspace
          </span>
        </div>
        <h1 className="mt-5 text-3xl lg:text-4xl font-bold tracking-tight text-stone-900 leading-tight">
          Early academic risk detection and guided subject recovery.
        </h1>
        <p className="mt-4 text-stone-600 text-sm leading-relaxed max-w-lg">
          Built for JKLU CSE cohorts. Combines longitudinal Random Forest risk
          telemetry, 5,000-episode Q-learning intervention selection, and local
          Ollama + FAISS course tutoring.
        </p>
      </div>

      <div className="mt-8 space-y-3 border-t border-stone-300/70 pt-6 text-sm">
        <div className="flex items-start gap-3">
          <Cpu className="w-4 h-4 text-sage-700 mt-0.5 shrink-0" />
          <p className="text-stone-700">
            <span className="text-stone-900 font-semibold">Explainable Risk &amp; RL Engine:</span>{" "}
            Predicts 4-week trajectory drops and updates intervention Q-values live.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <BookOpenCheck className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <p className="text-stone-700">
            <span className="text-stone-900 font-semibold">Subject-Scoped Study Studio:</span>{" "}
            Grounds qwen2.5:7b answers and 5-MCQ quizzes in verified faculty notes.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-mono text-stone-600">
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${health ? "bg-sage-700" : "bg-rose-600"}`} />
          {health ? "FastAPI + SQLite Ready" : "Backend Offline"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              health?.ollama_online ? "bg-sage-700" : "bg-amber-600"
            }`}
          />
          {health?.ollama_online ? "Ollama Live" : "Ollama Standby"}
        </span>
        {health && <span>{health.rl_episodes.toLocaleString()} RL Episodes</span>}
      </div>
    </section>
  );
}
