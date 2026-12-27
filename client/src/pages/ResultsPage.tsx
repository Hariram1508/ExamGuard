import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, ShieldCheck, ShieldAlert } from "lucide-react";
import api from "../api";
import type { AttemptItem } from "../types";

export function ResultsPage() {
  const [items, setItems] = useState<AttemptItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/attempts/mine")
      .then((res) => setItems(res.data.attempts))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <h1 className="text-3xl font-extrabold">My results</h1>
      <p className="mb-7 mt-2 text-sm text-slate-500">
        Inspect detailed answer reviews, explanations, integrity logs, and printable certificates.
      </p>

      <div className="rounded-2xl bg-white shadow-soft">
        <div className="border-b p-5 font-extrabold">Assessment history</div>
        {items.map((a) => (
          <div
            key={a._id}
            className="flex flex-wrap items-center justify-between gap-4 border-b p-5 last:border-b-0"
          >
            <div>
              <b className="text-base">{a.exam?.title}</b>
              <p className="mt-1 text-xs text-slate-400">
                {a.exam?.subject} · {new Date(a.submittedAt).toLocaleString()}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    a.passed ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                  }`}
                >
                  {a.passed ? "PASSED" : "NEEDS IMPROVEMENT"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    a.trustScore >= 80
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {a.trustScore >= 80 ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
                  Trust {a.trustScore}%
                </span>
                {a.submitReason && a.submitReason !== "manual" && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    Auto: {a.submitReason.replace("_", " ")}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-5">
              <div className="text-right">
                <b className="text-2xl text-indigo-700">{a.percentage}%</b>
                <p className="text-xs text-slate-400">
                  {a.score}/{a.totalMarks} marks
                </p>
              </div>
              <Link
                to={`/results/${a._id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Award size={14} /> Review
              </Link>
            </div>
          </div>
        ))}
        {!loading && !items.length && (
          <p className="p-10 text-center text-slate-500">
            No results yet. Complete an examination to see your score and explanations.
          </p>
        )}
      </div>
    </>
  );
}
