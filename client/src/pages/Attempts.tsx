import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Eye, Search, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import { Attempt } from "../types";

export function Attempts() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [query, setQuery] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  useEffect(() => {
    api
      .get("/attempts")
      .then((res) => setAttempts(res.data.attempts))
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attempts.filter((a) => {
      if (flaggedOnly && a.warningCount === 0) return false;
      if (!q) return true;
      const examTitle = ((a.exam as { title?: string })?.title || "").toLowerCase();
      const studentName = (a.student?.name || "").toLowerCase();
      const studentEmail = (a.student?.email || "").toLowerCase();
      return (
        examTitle.includes(q) || studentName.includes(q) || studentEmail.includes(q)
      );
    });
  }, [attempts, query, flaggedOnly]);

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">All attempts</h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor student submissions, scores, and ExamGuard proctoring trust reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter student or exam..."
              className="rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
            />
            Flagged only
          </label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-4">Student</th>
              <th className="p-4">Exam</th>
              <th className="p-4">Score</th>
              <th className="p-4">Proctoring Trust</th>
              <th className="p-4">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a._id} className="border-t">
                <td className="p-4 font-bold">
                  {a.student?.name}
                  <small className="block font-normal text-slate-400">
                    {a.student?.email}
                  </small>
                </td>
                <td className="p-4">
                  <div className="font-semibold">
                    {(a.exam as { title?: string })?.title}
                  </div>
                  {a.autoSubmitted && (
                    <small className="text-amber-600">
                      Auto-submitted: {a.autoSubmitReason}
                    </small>
                  )}
                </td>
                <td className="p-4">
                  <span className="font-bold text-indigo-600">
                    {a.score}/{a.totalMarks} ({a.percentage}%)
                  </span>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      a.passed
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {a.passed ? "PASS" : "FAIL"}
                  </span>
                </td>
                <td className="p-4">
                  {a.warningCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                      <AlertTriangle size={13} /> {a.warningCount} warning(s) · {a.trustScore}%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                      <ShieldCheck size={13} /> Clean · 100%
                    </span>
                  )}
                </td>
                <td className="p-4">
                  <Link
                    to={`/results/${a._id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye size={13} /> Inspect
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p className="p-10 text-center text-sm text-slate-500">
            No matching submissions found.
          </p>
        )}
      </div>
    </>
  );
}
