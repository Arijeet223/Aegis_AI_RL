"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { generateRagQuiz, submitRagQuiz } from "@/lib/api";
import type { QuizQuestion } from "@/types";

export function QuizModal({
  open,
  studentId,
  subjectId,
  subjectLabel,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  studentId: string;
  subjectId: string;
  subjectLabel: string;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<{
    correct: number;
    total: number;
    quiz_score: number;
    new_quiz_avg: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !subjectId) return;
    setLoading(true);
    setResult(null);
    setAnswers({});
    setError(null);
    generateRagQuiz({ subject_id: subjectId, student_id: studentId })
      .then((res) => setQuestions(res.questions))
      .catch((err) => setError(err instanceof Error ? err.message : "Quiz generation failed."))
      .finally(() => setLoading(false));
  }, [open, subjectId, studentId]);

  if (!open) return null;

  async function handleSubmit() {
    const selected = questions.map((_, i) => answers[i] ?? -1);
    const correctIndices = questions.map((q) => q.correct_index);
    setLoading(true);
    try {
      const res = await submitRagQuiz({
        student_id: studentId,
        subject_id: subjectId,
        answers: selected,
        correct_indices: correctIndices,
      });
      setResult(res);
      await onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to score quiz.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Adaptive Diagnostic Quiz · {subjectLabel}
            </h3>
            <p className="text-xs text-slate-500">
              5 MCQs generated from indexed subject materials. Score updates your quiz average.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {loading && questions.length === 0 && (
            <p className="text-sm text-slate-600 py-8 text-center">
              Generating grounded 5-MCQ quiz from FAISS chunks...
            </p>
          )}
          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-3">
              {error}
            </p>
          )}
          {result && (
            <div className="p-4 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Scored {result.correct}/{result.total} ({result.quiz_score}%)
                </p>
                <p>
                  Updated subject quiz average in SQLite: {result.new_quiz_avg}%. Risk & RL refreshed.
                </p>
              </div>
            </div>
          )}

          {questions.map((q, qIdx) => (
            <div key={qIdx} className="p-4 rounded-lg border border-slate-200 space-y-2.5">
              <p className="text-xs font-semibold text-slate-900">
                {qIdx + 1}. {q.question}
              </p>
              <div className="space-y-1.5">
                {q.options.map((opt, oIdx) => {
                  const picked = answers[qIdx] === oIdx;
                  const showCorrect = result && q.correct_index === oIdx;
                  return (
                    <label
                      key={oIdx}
                      className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer ${
                        showCorrect
                          ? "border-teal-400 bg-teal-50"
                          : picked
                          ? "border-cobalt-700 bg-cobalt-50/50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${qIdx}`}
                        checked={picked}
                        disabled={result !== null}
                        onChange={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              {result && (
                <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded">
                  {q.explanation}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
          >
            Close
          </button>
          {!result && questions.length > 0 && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || Object.keys(answers).length < questions.length}
              className="px-4 py-2 rounded-lg bg-cobalt-800 hover:bg-cobalt-900 text-white text-xs font-medium disabled:opacity-50"
            >
              Submit Quiz
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
