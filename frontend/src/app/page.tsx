"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Users } from "lucide-react";
import { LoginFeaturePanel } from "@/components/LoginFeaturePanel";
import { getHealth, loginCredentials, loginDemo, registerStudent } from "@/lib/api";
import { saveUserSession } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("aarav.sharma@jklu.edu.in");
  const [password, setPassword] = useState("aegis123");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regRollNo, setRegRollNo] = useState("");
  const [regSemester, setRegSemester] = useState(5);
  const [regPassword, setRegPassword] = useState("");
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

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading("register");
    try {
      const { user } = await registerStudent({
        name: regName,
        email: regEmail,
        password: regPassword,
        roll_no: regRollNo,
        semester: regSemester,
      });
      saveUserSession(user);
      router.push("/student");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-12 bg-[#F7F5F0]">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 border border-stone-200 bg-white rounded-xl overflow-hidden shadow-sm">
        <LoginFeaturePanel health={health} />

        <section className="lg:col-span-5 p-8 lg:p-10 flex flex-col justify-center">
          <div className="flex rounded-lg border border-stone-200 bg-[#F7F5F0] p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === "signin"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === "register"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              Create Student Account
            </button>
          </div>

          {mode === "signin" ? (
            <>
              <h2 className="text-xl font-semibold text-stone-900">Sign in to AegisLearn</h2>
              <p className="mt-1 text-sm text-stone-600">
                Launch a pre-seeded demo profile or sign in with campus credentials.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemo("student")}
                  disabled={loading !== null}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-stone-300 hover:border-sage-700 hover:bg-sage-50/60 text-left transition-colors disabled:opacity-60"
                >
                  <span className="flex items-center gap-3">
                    <GraduationCap className="w-5 h-5 text-sage-700" />
                    <span>
                      <span className="block text-sm font-semibold text-stone-900">
                        Aarav Sharma (Student)
                      </span>
                      <span className="block text-xs text-stone-500 font-mono">
                        2024CSE001 · Sem 5 · CS301–CS305
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-medium text-sage-800">
                    {loading === "student" ? "Opening..." : "Demo"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemo("teacher")}
                  disabled={loading !== null}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-stone-300 hover:border-sage-700 hover:bg-sage-50/60 text-left transition-colors disabled:opacity-60"
                >
                  <span className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-sage-700" />
                    <span>
                      <span className="block text-sm font-semibold text-stone-900">
                        Prof. Rajesh Verma (Faculty)
                      </span>
                      <span className="block text-xs text-stone-500 font-mono">
                        60 Students · Bell Curve &amp; RL Diagnostics
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-medium text-sage-800">
                    {loading === "teacher" ? "Opening..." : "Demo"}
                  </span>
                </button>
              </div>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-stone-200" />
                <span className="text-xs text-stone-500">or credentials</span>
                <div className="h-px flex-1 bg-stone-200" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Institutional email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                </div>
                {error && (
                  <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading !== null}
                  className="w-full py-2.5 px-4 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {loading === "form" ? "Signing in..." : "Sign in"}
                </button>
                <p className="text-xs text-stone-500 font-mono">
                  Demo password for seeded accounts: aegis123
                </p>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold text-stone-900">Create Student Account</h2>
              <p className="mt-1 text-sm text-stone-600">
                Register to track subject evaluations, notes, and progress.
              </p>

              <form onSubmit={handleRegister} className="mt-5 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Full name
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Riya Mehta"
                    required
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Roll number
                    </label>
                    <input
                      type="text"
                      value={regRollNo}
                      onChange={(e) => setRegRollNo(e.target.value)}
                      placeholder="e.g. 2024CSE061"
                      required
                      className="w-full px-3 py-2 text-sm font-mono uppercase border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Semester
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={regSemester}
                      onChange={(e) => setRegSemester(Number(e.target.value))}
                      required
                      className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Institutional email
                  </label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="riya.mehta@jklu.edu.in"
                    required
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    minLength={4}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 4 characters"
                    required
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                </div>
                {error && (
                  <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading !== null}
                  className="w-full py-2.5 px-4 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {loading === "register" ? "Creating account..." : "Create Student Account"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
