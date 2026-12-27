import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Edit3,
  Search,
  ShieldAlert,
  Shuffle,
  Trash2,
  Upload,
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import type { ExamItem } from "../types";

export function ExamsPage() {
  const { user } = useAuth();
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [importTarget, setImportTarget] = useState<ExamItem | null>(null);
  const [importJson, setImportJson] = useState("");
  const [importError, setImportError] = useState("");

  const load = () =>
    api
      .get("/exams")
      .then((res) => setExams(res.data.exams))
      .catch((err) => setError(err.response?.data?.message || "Unable to load exams"));

  useEffect(() => {
    load();
  }, []);

  const togglePublish = async (id: string) => {
    try {
      await api.patch(`/exams/${id}/publish`);
      load();
    } catch (err: any) {
      alert(err.response?.data?.message || "Unable to update status");
    }
  };

  const deleteExam = async (exam: ExamItem) => {
    if (!window.confirm(`Delete "${exam.title}" and all its student attempts?`)) return;
    try {
      await api.delete(`/exams/${exam._id}`);
      load();
    } catch (err: any) {
      alert(err.response?.data?.message || "Unable to delete exam");
    }
  };

  const handleImport = async () => {
    if (!importTarget) return;
    setImportError("");
    try {
      const parsed = JSON.parse(importJson);
      const questions = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(questions) || !questions.length) {
        setImportError("JSON must be an array of questions.");
        return;
      }
      await api.post(`/exams/${importTarget._id}/import-questions`, { questions });
      setImportTarget(null);
      setImportJson("");
      load();
    } catch (err: any) {
      setImportError(err.response?.data?.message || "Invalid JSON format");
    }
  };

  const isAdmin = user?.role === "admin";
  const subjects = ["All", ...Array.from(new Set(exams.map((e) => e.subject)))];
  const filteredExams = exams.filter((e) => {
    const matchesSubject = subjectFilter === "All" || e.subject === subjectFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      e.title.toLowerCase().includes(q) ||
      e.subject.toLowerCase().includes(q) ||
      (e.description || "").toLowerCase().includes(q);
    return matchesSubject && matchesSearch;
  });

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Examinations</h1>
          <p className="mt-2 text-sm text-slate-500">
            {isAdmin
              ? "Create, edit, publish, import questions, and manage schedules."
              : "Start available exams or review your completed assessments."}
          </p>
        </div>
        {isAdmin && (
          <Link
            to="/create"
            className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-indigo-700"
          >
            ＋ Create exam
          </Link>
        )}
      </div>

      {error && <p className="mb-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-600">{error}</p>}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exams by title or subject…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {subjects.map((sub) => (
            <button
              key={sub}
              onClick={() => setSubjectFilter(sub)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                subjectFilter === sub
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {filteredExams.map((exam) => {
          const att = exam.myAttempt;
          const completed = att && att.status !== "in_progress";
          const inProgress = att && att.status === "in_progress";

          return (
            <article
              key={exam._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-soft"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                    <BookOpenCheck />
                  </span>
                  <div className="flex flex-wrap justify-end gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                        exam.status === "published"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {exam.status}
                    </span>
                    {!isAdmin && completed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">
                        <CheckCircle2 size={13} /> Attempted ({att.percentage}%)
                      </span>
                    )}
                    {!isAdmin && exam.notStarted && (
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">
                        Upcoming
                      </span>
                    )}
                    {!isAdmin && !completed && exam.ended && (
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-600">
                        Closed
                      </span>
                    )}
                  </div>
                </div>

                <small className="mt-5 block font-bold uppercase tracking-widest text-indigo-500">
                  {exam.subject}
                </small>
                <h2 className="mt-1 text-xl font-extrabold">{exam.title}</h2>
                <p className="mt-2 min-h-10 text-sm text-slate-500">
                  {exam.description || "Proctored assessment prepared by your institution."}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {exam.requireFullscreen && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      <ShieldAlert size={12} /> Fullscreen · Max {exam.maxViolations} warnings
                    </span>
                  )}
                  {exam.requireWebcam && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
                      ● Webcam Snapshots
                    </span>
                  )}
                  {exam.negativeMarking > 0 && (
                    <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600">
                      -{exam.negativeMarking} negative mark
                    </span>
                  )}
                  {(exam.shuffleQuestions || exam.shuffleOptions) && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-600">
                      <Shuffle size={12} /> Shuffled
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-4 border-t pt-4 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={14} /> {exam.durationMinutes} min
                  </span>
                  <span>{exam.questionCount ?? exam.questions?.length ?? 0} questions</span>
                  <span>{exam.totalMarks} marks</span>
                  <span>Pass {exam.passPercentage ?? 40}%</span>
                  {isAdmin && <span>{exam.attemptCount ?? 0} submissions</span>}
                </div>

                {(exam.startsAt || exam.endsAt) && (
                  <p className="mt-2 text-[11px] text-slate-400">
                    {exam.startsAt && `Opens: ${new Date(exam.startsAt).toLocaleString()} `}
                    {exam.endsAt && `· Closes: ${new Date(exam.endsAt).toLocaleString()}`}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {isAdmin ? (
                  <>
                    <button
                      onClick={() => togglePublish(exam._id)}
                      className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      {exam.status === "published" ? "Unpublish" : "Publish"}
                    </button>
                    <Link
                      to={`/edit/${exam._id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 size={14} /> Edit
                    </Link>
                    <button
                      onClick={() => {
                        setImportTarget(exam);
                        setImportError("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Upload size={14} /> Import JSON
                    </button>
                    <button
                      onClick={() => deleteExam(exam)}
                      className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </>
                ) : completed ? (
                  <Link
                    to={`/results/${att.id}`}
                    className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    View review &amp; certificate →
                  </Link>
                ) : inProgress ? (
                  <Link
                    to={`/exam/${exam._id}`}
                    className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-600"
                  >
                    Resume exam →
                  </Link>
                ) : exam.notStarted || exam.ended ? (
                  <span className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-400">
                    {exam.notStarted ? "Not open yet" : "Exam closed"}
                  </span>
                ) : (
                  <Link
                    to={`/exam/${exam._id}`}
                    className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                  >
                    Start exam →
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!filteredExams.length && !error && (
        <p className="rounded-2xl bg-white p-10 text-center text-slate-500 shadow-soft">
          No exams match your filter.
        </p>
      )}

      {importTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-xl font-extrabold">Import questions (JSON)</h3>
            <p className="mt-1 text-xs text-slate-500">
              Adding to <b>{importTarget.title}</b>. Expected format:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-[11px] text-indigo-200">
{`[
  {
    "prompt": "What is 2 + 2?",
    "options": ["3", "4", "5", "6"],
    "correctAnswer": 1,
    "marks": 1,
    "explanation": "2 plus 2 equals 4."
  }
]`}
            </pre>
            <textarea
              rows={7}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder="Paste JSON array here…"
              className="field font-mono text-xs"
            />
            {importError && <p className="mt-2 text-xs font-bold text-rose-600">{importError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setImportTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={handleImport}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white"
              >
                Import questions
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
