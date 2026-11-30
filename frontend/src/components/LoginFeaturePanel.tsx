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
    <section className="lg:col-span-7 p-8 lg:p-10 bg-slate-900 text-slate-100 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2.5 text-cobalt-100">
          <ShieldCheck className="w-6 h-6 text-teal-400" />
          <span className="font-mono text-sm tracking-tight">AegisLearn AI</span>
        </div>
        <h1 className="mt-5 text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
          Early academic risk detection and guided subject recovery.
        </h1>
        <p className="mt-4 text-slate-300 text-sm leading-relaxed max-w-lg">
          Built for JKLU CSE cohorts across CS301–CS305. Combines longitudinal Random
          Forest risk telemetry, 5,000-episode Q-learning intervention selection, and
          local Ollama + FAISS course tutoring.
        </p>
      </div>

      <div className="mt-8 space-y-3 border-t border-slate-800 pt-6 text-sm">
        <div className="flex items-start gap-3">
          <Cpu className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
          <p className="text-slate-300">
            <span className="text-white font-medium">Explainable Risk &amp; RL Engine:</span>{" "}
            Predicts 4-week trajectory drops and updates intervention Q-values live.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <BookOpenCheck className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
          <p className="text-slate-300">
            <span className="text-white font-medium">Subject-Scoped RAG Studio:</span>{" "}
            Grounds qwen2.5:7b answers and 5-MCQ quizzes in verified faculty notes.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${health ? "bg-teal-400" : "bg-rose-400"}`} />
          {health ? "FastAPI + SQLite Ready" : "Backend Offline"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              health?.ollama_online ? "bg-teal-400" : "bg-amber-400"
            }`}
          />
          {health?.ollama_online ? "Ollama Live" : "Ollama Standby"}
        </span>
        {health && <span>{health.rl_episodes.toLocaleString()} RL Episodes</span>}
      </div>
    </section>
  );
}
