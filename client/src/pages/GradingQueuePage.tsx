import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ClipboardCheck, Eye } from "lucide-react";
import api from "../api";
import type { AttemptItem, ReviewItem } from "../types";

export function GradingQueuePage() {
  const [attempts, setAttempts] = useState<AttemptItem[]>([]);
  const [selected, setSelected] = useState<AttemptItem | null>(null);
  const [review, setReview] = useState<ReviewItem[]>([]);
  const [grades, setGrades] = useState<Record<string, { marksAwarded: number; feedback: string }>>(
    {}
  );
  const [saving, setSaving] = useState(false);

  const loadQueue = () =>
    api
      .get("/attempts/grading/pending")
      .then((res) => setAttempts(res.data.attempts || []))
      .catch(() => {});

  useEffect(() => {
    loadQueue();
  }, []);

  const openAttempt = async (id: string) => {
    const res = await api.get(`/attempts/${id}`);
    setSelected(res.data.attempt);
    setReview(res.data.review || []);
    const initial: Record<string, { marksAwarded: number; feedback: string }> = {};
    for (const item of res.data.review || []) {
      if (item.type === "descriptive") {
        initial[item.questionId] = {
          marksAwarded: item.marksAwarded || 0,
          feedback: item.feedback || "",
        };
      }
    }
    setGrades(initial);
  };

  const submitGrades = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const payload = {
        grades: Object.entries(grades).map(([questionId, g]) => ({
          questionId,
          marksAwarded: Number(g.marksAwarded),
          feedback: g.feedback,
        })),
      };
      await api.patch(`/attempts/${selected._id}/grade`, payload);
      setSelected(null);
      setReview([]);
      loadQueue();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to save grades");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <h1 className="flex items-center gap-3 text-3xl font-extrabold">
        <ClipboardCheck className="text-indigo-600" /> Manual Grading Queue
      </h1>
      <p className="mb-7 mt-2 text-sm text-slate-500">
        Review and award marks for student short-answer / descriptive submissions.
      </p>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <div className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="mb-4 text-sm font-extrabold">Pending Submissions ({attempts.length})</h2>
          <div className="space-y-3">
            {attempts.map((a) => (
              <div
                key={a._id}
                className={`rounded-xl border p-4 transition ${
                  selected?._id === a._id
                    ? "border-indigo-500 bg-indigo-50/40"
                    : "border-slate-100 hover:bg-slate-50"
                }`}
              >
                <b className="block text-sm">{a.student?.name}</b>
                <p className="text-xs text-slate-500">{a.exam?.title}</p>
                <div className="mt-2 flex items-center justify-between">
                  <small className="text-slate-400">
                    {new Date(a.submittedAt).toLocaleDateString()}
                  </small>
                  <button
                    onClick={() => openAttempt(a._id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Eye size={13} /> Grade
                  </button>
                </div>
              </div>
            ))}
            {!attempts.length && (
              <p className="flex flex-col items-center gap-2 py-10 text-center text-xs text-slate-400">
                <CheckCircle2 size={28} className="text-emerald-400" />
                All caught up! No pending descriptive answers.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-soft">
          {!selected ? (
            <p className="py-16 text-center text-sm text-slate-400">
              Select a submission from the left to grade descriptive answers.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between border-b pb-4">
                <div>
                  <h2 className="text-lg font-extrabold">{selected.examTitle}</h2>
                  <p className="text-xs text-slate-500">
                    Candidate: <b>{(selected.student as any)?.name}</b>
                  </p>
                </div>
                <Link
                  to={`/results/${selected._id}`}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  Full review →
                </Link>
              </div>

              {review
                .filter((r) => r.type === "descriptive")
                .map((q) => (
                  <div key={q.questionId} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex justify-between text-xs font-bold text-slate-400">
                      <span>DESCRIPTIVE ANSWER</span>
                      <span>Max {q.marks} marks</span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold">{q.prompt}</h3>
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                      {q.textAnswer || <em className="text-slate-400">No answer provided</em>}
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-[120px_1fr]">
                      <label className="text-xs font-bold">
                        Marks
                        <input
                          type="number"
                          min={0}
                          max={q.marks}
                          step="0.5"
                          className="field py-2"
                          value={grades[q.questionId]?.marksAwarded ?? 0}
                          onChange={(e) =>
                            setGrades((prev) => ({
                              ...prev,
                              [q.questionId]: {
                                ...prev[q.questionId],
                                marksAwarded: +e.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                      <label className="text-xs font-bold">
                        Feedback
                        <input
                          className="field py-2"
                          placeholder="Optional feedback for student…"
                          value={grades[q.questionId]?.feedback ?? ""}
                          onChange={(e) =>
                            setGrades((prev) => ({
                              ...prev,
                              [q.questionId]: {
                                ...prev[q.questionId],
                                feedback: e.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                    </div>
                  </div>
                ))}

              <button
                disabled={saving}
                onClick={submitGrades}
                className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? "Saving grades…" : "Finalize grades & recalculate score"}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
