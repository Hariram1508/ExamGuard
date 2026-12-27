import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  Award,
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Printer,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import type { AttemptItem, ReviewItem } from "../types";

export function AttemptReviewPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const [attempt, setAttempt] = useState<AttemptItem | null>(null);
  const [review, setReview] = useState<ReviewItem[]>([]);
  const [tab, setTab] = useState<"review" | "certificate">("review");
  const [coach, setCoach] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/attempts/${id}`)
      .then((res) => {
        setAttempt(res.data.attempt);
        setReview(res.data.review || []);
      })
      .catch((err) => setError(err.response?.data?.message || "Unable to load result"));
    api
      .get(`/ai/study-coach/${id}`)
      .then((res) => setCoach(res.data))
      .catch(() => {});
  }, [id]);

  if (error) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-soft">
        <p className="font-bold text-rose-600">{error}</p>
        <Link
          to={user?.role === "admin" ? "/attempts" : "/results"}
          className="mt-4 inline-block text-sm font-bold text-indigo-600"
        >
          ← Back
        </Link>
      </div>
    );
  }

  if (!attempt) {
    return <p className="text-sm font-semibold text-slate-500">Loading result review…</p>;
  }

  const studentName = (attempt.student as any)?.name || user?.name || "Student";
  const reasonLabel =
    attempt.submitReason === "timer_expired"
      ? "Auto-submitted (Timer expired)"
      : attempt.submitReason === "max_violations"
      ? "Auto-submitted (Max proctoring warnings)"
      : attempt.submitReason === "proctor_forced"
      ? "Auto-submitted (Ended by live proctor)"
      : "Submitted manually";

  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={user?.role === "admin" ? "/attempts" : "/results"}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft size={16} /> Back to {user?.role === "admin" ? "all attempts" : "my results"}
        </Link>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab("review")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "review"
                ? "bg-indigo-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Answer Review
          </button>
          <button
            onClick={() => setTab("certificate")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "certificate"
                ? "bg-indigo-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Scorecard / Certificate
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111d42] px-4 py-2 text-xs font-bold text-white hover:bg-indigo-900"
          >
            <Printer size={14} /> Print / Save PDF
          </button>
        </div>
      </div>

      {(location.state as any)?.fresh && (
        <div className="no-print mb-5 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
          <Award size={20} />
          <span>Assessment recorded! ({reasonLabel})</span>
        </div>
      )}

      {tab === "certificate" ? (
        <div className="certificate-frame rounded-3xl border-[6px] border-double border-indigo-900 bg-white p-10 text-center shadow-soft">
          <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-indigo-600">
            ExamGuard Assessment Suite
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[#111d42]">
            {attempt.passed ? "Certificate of Achievement" : "Official Performance Scorecard"}
          </h1>
          <p className="mt-4 text-sm text-slate-500">This certifies that</p>
          <div className="mt-2 text-3xl font-extrabold text-indigo-700">{studentName}</div>
          <p className="mt-4 text-sm text-slate-500">completed the proctored examination</p>
          <h2 className="mt-2 text-2xl font-extrabold text-[#111d42]">{attempt.examTitle}</h2>
          <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-400">
            {attempt.subject}
          </p>

          <div className="mx-auto mt-8 grid max-w-lg grid-cols-3 gap-4 rounded-2xl bg-slate-50 p-5">
            <div>
              <b className="block text-2xl text-indigo-700">{attempt.percentage}%</b>
              <small className="text-xs text-slate-500">
                Score ({attempt.score}/{attempt.totalMarks})
              </small>
            </div>
            <div>
              <b
                className={`block text-2xl ${
                  attempt.passed ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {attempt.passed ? "PASS" : "FAIL"}
              </b>
              <small className="text-xs text-slate-500">
                Pass req: {attempt.passPercentage}%
              </small>
            </div>
            <div>
              <b className="block text-2xl text-[#111d42]">{attempt.trustScore}%</b>
              <small className="text-xs text-slate-500">Trust Score</small>
            </div>
          </div>

          <div className="mt-8 flex items-center justify-between border-t pt-6 text-xs text-slate-400">
            <span>Date: {new Date(attempt.submittedAt).toLocaleDateString()}</span>
            <span>Ref: EG-{attempt._id.slice(-8).toUpperCase()}</span>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Header */}
          <div className="print-card rounded-2xl bg-white p-6 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <small className="font-bold uppercase tracking-widest text-indigo-600">
                  {attempt.subject}
                </small>
                <h1 className="mt-1 text-2xl font-extrabold">{attempt.examTitle}</h1>
                <p className="mt-1 text-xs text-slate-500">
                  Candidate: <b>{studentName}</b> · {reasonLabel}
                </p>
              </div>
              <div className="text-right">
                <div className="text-4xl font-extrabold text-indigo-700">{attempt.percentage}%</div>
                <span
                  className={`mt-1 inline-block rounded-full px-3 py-0.5 text-xs font-bold ${
                    attempt.passed
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-600"
                  }`}
                >
                  {attempt.passed ? "PASSED" : "FAILED"} · {attempt.score}/{attempt.totalMarks} marks
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <small className="text-xs text-slate-400">Correct</small>
                <b className="block text-lg text-emerald-600">
                  {review.filter((r) => r.isCorrect).length}/{review.length}
                </b>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <small className="text-xs text-slate-400">Trust Score</small>
                <b
                  className={`block text-lg ${
                    attempt.trustScore >= 80 ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {attempt.trustScore}%
                </b>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <small className="text-xs text-slate-400">Violations</small>
                <b className="block text-lg text-slate-800">{attempt.violationCount}</b>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <small className="text-xs text-slate-400">Submitted</small>
                <b className="block text-xs text-slate-700">
                  {new Date(attempt.submittedAt).toLocaleString()}
                </b>
              </div>
            </div>
          </div>

          {/* Proctoring Integrity Log */}
          <div className="print-card mt-5 rounded-2xl bg-white p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              {attempt.violationCount === 0 ? (
                <ShieldCheck className="text-emerald-500" size={18} />
              ) : (
                <AlertTriangle className="text-amber-500" size={18} />
              )}
              Proctoring Integrity Log
            </h2>
            {attempt.violationCount === 0 ? (
              <p className="mt-2 text-xs text-emerald-700">
                Clean attempt — zero tab switches, fullscreen exits, or policy violations detected.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {attempt.violations?.map((v, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-xs text-amber-900"
                  >
                    <span className="font-bold uppercase">{v.type.replace("_", " ")}</span>
                    <span>{v.message}</span>
                    <span className="text-amber-700">
                      {new Date(v.occurredAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Webcam Snapshots Gallery */}
          {attempt.snapshots && attempt.snapshots.length > 0 && (
            <div className="print-card mt-5 rounded-2xl bg-white p-6 shadow-soft">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <Camera className="text-indigo-500" size={18} />
                Webcam Proctoring Snapshots ({attempt.snapshots.length})
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {attempt.snapshots.map((snap, idx) => (
                  <div
                    key={idx}
                    className={`overflow-hidden rounded-xl border ${
                      snap.trigger === "violation" ? "border-rose-400" : "border-slate-200"
                    }`}
                  >
                    <img
                      src={snap.imageData}
                      alt={`Snapshot ${idx + 1}`}
                      className="h-28 w-full object-cover"
                    />
                    <div className="flex items-center justify-between bg-slate-50 px-2 py-1 text-[10px] font-bold">
                      <span
                        className={
                          snap.trigger === "violation" ? "text-rose-600" : "text-slate-600"
                        }
                      >
                        {snap.trigger.replace("_", " ").toUpperCase()}
                      </span>
                      <span className="text-slate-400">
                        {new Date(snap.capturedAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Weak-Area Study Coach */}
          {coach && (
            <div className="no-print mt-5 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 p-6 shadow-soft">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-900">
                <Sparkles className="text-indigo-600" size={18} />
                AI Weak-Area Study Coach
              </h2>
              <p className="mt-2 text-sm text-indigo-950">{coach.summary}</p>
              {coach.actionPlan?.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs font-semibold text-indigo-800">
                  {coach.actionPlan.map((step: string, i: number) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Detailed Question Breakdown */}
          <div className="mt-5 space-y-4">
            {review.map((item, idx) => (
              <div key={item.questionId} className="print-card rounded-2xl bg-white p-6 shadow-soft">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-slate-400">
                    QUESTION {idx + 1} · {(item.type || "mcq").toUpperCase()}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${
                      item.pendingReview
                        ? "bg-amber-50 text-amber-700"
                        : item.isCorrect
                        ? "bg-emerald-50 text-emerald-700"
                        : item.type !== "descriptive" && item.selectedAnswer === -1
                        ? "bg-slate-100 text-slate-500"
                        : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {item.pendingReview ? (
                      "Pending Manual Grade"
                    ) : item.isCorrect ? (
                      <>
                        <CheckCircle2 size={13} /> Awarded (+{item.marksAwarded})
                      </>
                    ) : item.type !== "descriptive" && item.selectedAnswer === -1 ? (
                      "Skipped (0)"
                    ) : (
                      <>
                        <XCircle size={13} /> Incorrect ({item.marksAwarded})
                      </>
                    )}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{item.prompt}</h3>

                {item.type === "descriptive" ? (
                  <div className="mt-3 space-y-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
                      {item.textAnswer || <em className="text-slate-400">No answer submitted.</em>}
                    </div>
                    {item.feedback && (
                      <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
                        <b>Grader Feedback:</b> {item.feedback}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2">
                    {item.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === item.correctAnswer;
                      const isSelected = oIdx === item.selectedAnswer;
                      return (
                        <div
                          key={oIdx}
                          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                            isCorrect
                              ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-800"
                              : isSelected
                              ? "border-rose-300 bg-rose-50 font-semibold text-rose-700"
                              : "border-slate-100 text-slate-600"
                          }`}
                        >
                          <span>
                            <b className="mr-2">{String.fromCharCode(65 + oIdx)}.</b>
                            {opt}
                          </span>
                          {isCorrect && <span className="text-[11px] font-bold">✓ Correct answer</span>}
                          {isSelected && !isCorrect && (
                            <span className="text-[11px] font-bold">Your choice</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {item.explanation && (
                  <div className="mt-3 rounded-xl bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-900">
                    <b>Explanation:</b> {item.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
