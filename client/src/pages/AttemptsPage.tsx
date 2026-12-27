import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Download, Eye, ShieldCheck } from "lucide-react";
import api from "../api";
import type { AttemptItem, ExamItem } from "../types";

export function AttemptsPage() {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<AttemptItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [examFilter, setExamFilter] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(searchParams.get("flagged") === "true");

  useEffect(() => {
    api.get("/exams").then((res) => setExams(res.data.exams || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const params: Record<string, string> = {};
    if (examFilter) params.examId = examFilter;
    if (flaggedOnly) params.flagged = "true";
    api
      .get("/attempts", { params })
      .then((res) => setItems(res.data.attempts || []))
      .catch(() => {});
  }, [examFilter, flaggedOnly]);

  const exportCsv = () => {
    if (!items.length) return;
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Student Name",
      "Student Email",
      "Exam Title",
      "Subject",
      "Score",
      "Total Marks",
      "Percentage",
      "Result",
      "Trust Score",
      "Warnings",
      "Submit Reason",
      "Submitted At",
    ];
    const rows = items.map((a) => [
      a.student?.name,
      a.student?.email,
      a.exam?.title,
      a.exam?.subject,
      a.score,
      a.totalMarks,
      `${a.percentage}%`,
      a.passed ? "PASS" : "FAIL",
      `${a.trustScore}%`,
      a.violationCount,
      a.submitReason || "manual",
      new Date(a.submittedAt).toISOString(),
    ]);
    const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
      "\n"
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `examguard-attempts-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">All attempts</h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor student scores, proctoring warnings, and trust scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 outline-none"
          >
            <option value="">All exams</option>
            {exams.map((e) => (
              <option key={e._id} value={e._id}>
                {e.title}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
            />
            Flagged only
          </label>

          <button
            onClick={exportCsv}
            disabled={!items.length}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-4">Student</th>
              <th className="p-4">Exam</th>
              <th className="p-4">Score</th>
              <th className="p-4">Integrity</th>
              <th className="p-4">Submitted</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a._id} className="border-t hover:bg-slate-50/60">
                <td className="p-4 font-bold">
                  {a.student?.name}
                  <small className="block font-normal text-slate-400">{a.student?.email}</small>
                </td>
                <td className="p-4">
                  <span className="font-semibold">{a.exam?.title}</span>
                  <small className="block text-xs text-slate-400">{a.exam?.subject}</small>
                </td>
                <td className="p-4">
                  <span className="font-bold text-indigo-700">
                    {a.score}/{a.totalMarks} ({a.percentage}%)
                  </span>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      a.passed ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {a.passed ? "PASS" : "FAIL"}
                  </span>
                </td>
                <td className="p-4">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                      a.violationCount === 0
                        ? "bg-emerald-50 text-emerald-700"
                        : a.trustScore >= 60
                        ? "bg-amber-50 text-amber-700"
                        : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {a.violationCount === 0 ? (
                      <ShieldCheck size={13} />
                    ) : (
                      <AlertTriangle size={13} />
                    )}
                    {a.trustScore}% · {a.violationCount} warn
                  </span>
                </td>
                <td className="p-4 text-xs text-slate-500">
                  {new Date(a.submittedAt).toLocaleString()}
                  {a.submitReason && a.submitReason !== "manual" && (
                    <span className="block font-bold text-amber-600">
                      Auto: {a.submitReason.replace("_", " ")}
                    </span>
                  )}
                </td>
                <td className="p-4 text-right">
                  <Link
                    to={`/results/${a._id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Eye size={13} /> Inspect
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && (
          <p className="p-10 text-center text-slate-500">
            No matching submissions found.
          </p>
        )}
      </div>
    </>
  );
}
