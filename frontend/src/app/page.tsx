"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Users } from "lucide-react";
import { LoginFeaturePanel } from "@/components/LoginFeaturePanel";
import { getHealth, loginCredentials, loginDemo } from "@/lib/api";
import { saveUserSession } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("aarav.sharma@jklu.edu.in");
  const [password, setPassword] = useState("aegis123");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<{
    ollama_online: boolean;
    rf_trained: boolean;
    rl_episodes: number;
  } | null>(null);

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  async function handleDemo(role: "student" | "teacher") {
    setError(null);
    setLoading(role);
    try {
      const { user } = await loginDemo(role);
      saveUserSession(user);
      router.push(user.role === "teacher" ? "/teacher" : "/student");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to connect to backend.");
    } finally {
      setLoading(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading("form");
    try {
      const { user } = await loginCredentials(email, password);
      saveUserSession(user);
      router.push(user.role === "teacher" ? "/teacher" : "/student");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-12 bg-[#F6F8FA]">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 border border-slate-200 bg-white rounded-xl overflow-hidden">
        <LoginFeaturePanel health={health} />

        <section className="lg:col-span-5 p-8 lg:p-10 flex flex-col justify-center">
          <h2 className="text-xl font-semibold text-slate-900">Sign in to AegisLearn</h2>
          <p className="mt-1 text-sm text-slate-600">
            Launch a pre-seeded demo profile or sign in with campus credentials.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={() => handleDemo("student")}
              disabled={loading !== null}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-slate-300 hover:border-cobalt-700 hover:bg-cobalt-50/40 text-left transition-colors disabled:opacity-60"
            >
              <span className="flex items-center gap-3">
                <GraduationCap className="w-5 h-5 text-cobalt-800" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Aarav Sharma (Student)
                  </span>
                  <span className="block text-xs text-slate-500 font-mono">
                    2024CSE001 · Sem 5 · CS301–CS305
                  </span>
                </span>
              </span>
              <span className="text-xs font-medium text-cobalt-800">
                {loading === "student" ? "Opening..." : "Demo"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleDemo("teacher")}
              disabled={loading !== null}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-slate-300 hover:border-cobalt-700 hover:bg-cobalt-50/40 text-left transition-colors disabled:opacity-60"
            >
              <span className="flex items-center gap-3">
                <Users className="w-5 h-5 text-cobalt-800" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Prof. Rajesh Verma (Faculty)
                  </span>
                  <span className="block text-xs text-slate-500 font-mono">
                    60 Students · Bell Curve &amp; RL Diagnostics
                  </span>
                </span>
              </span>
              <span className="text-xs font-medium text-cobalt-800">
                {loading === "teacher" ? "Opening..." : "Demo"}
              </span>
            </button>
          </div>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-500">or credentials</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Institutional email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cobalt-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cobalt-700"
              />
            </div>
            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading !== null}
              className="w-full py-2.5 px-4 rounded-lg bg-cobalt-800 hover:bg-cobalt-900 text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {loading === "form" ? "Signing in..." : "Sign in"}
            </button>
            <p className="text-xs text-slate-500 font-mono">
              Demo password for seeded accounts: aegis123
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
