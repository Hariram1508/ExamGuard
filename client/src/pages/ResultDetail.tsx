import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { CertificateModal } from "../components/CertificateModal";
import { useAuth } from "../context/AuthContext";
import { api, getErrorMessage } from "../lib/api";
import { Attempt, Exam } from "../types";

export function ResultDetail() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();

  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState("");
  const [showCert, setShowCert] = useState(false);

  const isFresh = Boolean((location.state as { fresh?: unknown } | null)?.fresh);

  useEffect(() => {
    api
      .get(`/attempts/${id}`)
      .then((res) => setAttempt(res.data.attempt))
      .catch((err) => setError(getErrorMessage(err, "Unable to load attempt review")));
  }, [id]);

  if (error) return <p className="font-semibold text-rose-600">{error}</p>;
  if (!attempt) return <p className="text-sm text-slate-500">Loading review…</p>;

  const exam = attempt.exam as Exam;
  const studentName = attempt.student?.name || user?.name || "Student";

  return (
    <div className="mx-auto max-w-4xl pb-10">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={user?.role === "admin" ? "/attempts" : "/results"}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:underline"
        >
          <ArrowLeft size={16} /> Back
        </Link>
        <button
          onClick={() => setShowCert(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700"
        >
          <Award size={16} /> {attempt.passed ? "Download Certificate" : "Download Scorecard"}
        </button>
      </div>

      {isFresh && (
        <div className="no-print mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <b className="flex items-center gap-2">
            <CheckCircle2 size={18} /> Examination submitted successfully
          </b>
          <p className="mt-1 text-xs">
            Your answers have been graded and recorded. Review the breakdown below.
          </p>
        </div>
      )}

      <div className="no-print rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <small className="font-bold uppercase tracking-widest text-indigo-600">
              {exam.subject}
            </small>
            <h1 className="mt-1 text-2xl font-extrabold">{exam.title}</h1>
            <p className="mt-1 text-xs text-slate-400">
              Candidate: <b className="text-slate-600">{studentName}</b> · Submitted{" "}
              {attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString() : ""}
            </p>
          </div>
          <span
            className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${
              attempt.passed
                ? "bg-emerald-50 text-emerald-700"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {attempt.passed ? "PASSED" : "NOT PASSED"}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <small className="text-xs text-slate-400">Final Score</small>
            <div className="mt-1 text-2xl font-extrabold">
              {attempt.score}/{attempt.totalMarks}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <small className="text-xs text-slate-400">Percentage</small>
            <div className="mt-1 text-2xl font-extrabold text-indigo-600">
              {attempt.percentage}%
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <small className="text-xs text-slate-400">Trust Score</small>
            <div className="mt-1 flex items-center gap-1 text-2xl font-extrabold text-emerald-600">
              <ShieldCheck size={20} /> {attempt.trustScore}%
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <small className="text-xs text-slate-400">Proctor Warnings</small>
            <div className="mt-1 text-2xl font-extrabold text-amber-600">
              {attempt.warningCount}
            </div>
          </div>
        </div>

        {attempt.autoSubmitted && (
          <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
            Auto-submitted: {attempt.autoSubmitReason || "Session triggered auto-submit"}
          </div>
        )}
      </div>

      {attempt.violations?.length > 0 && (
        <div className="no-print mt-5 rounded-2xl border border-amber-200 bg-white p-6 shadow-soft">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-amber-800">
            <AlertTriangle size={18} /> Proctoring Violation Log ({attempt.violations.length})
          </h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {attempt.violations.map((v, i) => (
              <div key={i} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span>
                  <b className="uppercase text-amber-700">{v.type.replace("_", " ")}</b>
                  {v.details ? ` — ${v.details}` : ""}
                </span>
                <span className="text-slate-400">
                  {new Date(v.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="no-print mt-6 space-y-4">
        <h2 className="text-lg font-extrabold">Question-by-question review</h2>
        {exam.questions?.map((q, idx) => {
          const ans = attempt.answers.find((a) => String(a.questionId) === String(q._id));
          const selected = ans?.selectedAnswer ?? -1;
          const isCorrect = Boolean(ans?.isCorrect);

          return (
            <div
              key={q._id || idx}
              className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft"
            >
              <div className="mb-3 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-400">QUESTION {idx + 1}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                    isCorrect
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {isCorrect ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                  {ans?.marksAwarded ?? 0} / {q.marks} marks
                </span>
              </div>

              <h3 className="font-bold text-slate-900">{q.prompt}</h3>

              <div className="mt-4 grid gap-2">
                {q.options.map((opt, optIdx) => {
                  const isUserPick = selected === optIdx;
                  const isRight = q.correctAnswer === optIdx;
                  let style = "border-slate-200 bg-white text-slate-700";
                  if (isRight) style = "border-emerald-400 bg-emerald-50 text-emerald-900 font-bold";
                  else if (isUserPick && !isRight) {
                    style = "border-rose-400 bg-rose-50 text-rose-900 font-bold";
                  }

                  return (
                    <div
                      key={optIdx}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${style}`}
                    >
                      <span>
                        <b className="mr-2">{String.fromCharCode(65 + optIdx)}.</b>
                        {opt}
                      </span>
                      {isRight && <span className="text-xs">Correct answer</span>}
                      {isUserPick && !isRight && <span className="text-xs">Your pick</span>}
                    </div>
                  );
                })}
              </div>

              {selected === -1 && (
                <p className="mt-2 text-xs font-semibold text-slate-400">Not answered</p>
              )}

              {q.explanation && (
                <div className="mt-4 rounded-xl bg-indigo-50/70 p-3.5 text-xs leading-5 text-indigo-900">
                  <b>Explanation:</b> {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <CertificateModal
        open={showCert}
        onClose={() => setShowCert(false)}
        studentName={studentName}
        examTitle={exam.title}
        subject={exam.subject}
        score={attempt.score}
        totalMarks={attempt.totalMarks}
        percentage={attempt.percentage}
        passed={attempt.passed}
        trustScore={attempt.trustScore}
        submittedAt={attempt.submittedAt || attempt.startedAt}
        attemptId={attempt._id}
      />
    </div>
  );
}
