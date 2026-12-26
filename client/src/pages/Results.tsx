import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, CheckCircle2, FileText, ShieldCheck, XCircle } from "lucide-react";
import { api } from "../lib/api";
import { Attempt } from "../types";

export function Results() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);

  useEffect(() => {
    api
      .get("/attempts/mine")
      .then((res) => setAttempts(res.data.attempts))
      .catch(() => {});
  }, []);

  return (
    <>
      <h1 className="text-3xl font-extrabold">My results</h1>
      <p className="mb-7 mt-2 text-sm text-slate-500">
        Review your scores, answer explanations, proctoring trust reports, and certificates.
      </p>

      <div className="rounded-2xl border border-slate-100 bg-white shadow-soft">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-extrabold">Assessment history</h2>
          <span className="text-xs font-bold text-slate-400">
            {attempts.length} submission(s)
          </span>
        </div>

        {attempts.map((a) => {
          const exam = a.exam as { title?: string; subject?: string };
          return (
            <div
              key={a._id}
              className="flex flex-wrap items-center justify-between gap-4 border-b p-5 last:border-b-0"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-base">{exam?.title}</b>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      a.passed
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {a.passed ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {a.passed ? "Passed" : "Not passed"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {exam?.subject} ·{" "}
                  {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : ""}
                  {a.autoSubmitted && (
                    <span className="ml-2 font-semibold text-amber-600">
                      · Auto-submitted ({a.autoSubmitReason})
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5">
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
                    <ShieldCheck size={13} className="text-emerald-600" /> Trust {a.trustScore}%
                  </span>
                </div>
                <div className="text-right">
                  <b className="text-xl text-indigo-700">{a.percentage}%</b>
                  <p className="text-xs text-slate-400">
                    {a.score}/{a.totalMarks} marks
                  </p>
                </div>
                <Link
                  to={`/results/${a._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  {a.passed ? <Award size={14} /> : <FileText size={14} />}
                  Review & Certificate
                </Link>
              </div>
            </div>
          );
        })}

        {!attempts.length && (
          <p className="p-10 text-center text-sm text-slate-500">
            No results yet. Complete an examination to unlock your scorecard.
          </p>
        )}
      </div>
    </>
  );
}
