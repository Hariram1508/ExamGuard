import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api, getErrorMessage } from "../lib/api";
import { Exam } from "../types";

export function Exams() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [exams, setExams] = useState<Exam[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "secondary">("all");

  const load = () =>
    api
      .get("/exams")
      .then((res) => setExams(res.data.exams))
      .catch((err) => setError(getErrorMessage(err, "Unable to load exams")));

  useEffect(() => {
    load();
  }, []);

  const togglePublish = async (id: string) => {
    try {
      await api.patch(`/exams/${id}/publish`);
      load();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update status"));
    }
  };

  const removeExam = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" and all its attempts? This cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/exams/${id}`);
      load();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete exam"));
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter((e) => {
      const matchesQuery =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.subject.toLowerCase().includes(q);

      if (!matchesQuery) return false;
      if (filter === "all") return true;
      if (isAdmin) {
        return filter === "active" ? e.status === "published" : e.status === "draft";
      }
      const submitted = e.myAttempt?.status === "submitted";
      return filter === "active" ? !submitted : submitted;
    });
  }, [exams, query, filter, isAdmin]);

  const getScheduleState = (e: Exam) => {
    const now = Date.now();
    if (e.scheduledStart && now < new Date(e.scheduledStart).getTime()) {
      return {
        locked: true,
        label: `Opens ${new Date(e.scheduledStart).toLocaleString()}`,
      };
    }
    if (e.scheduledEnd && now > new Date(e.scheduledEnd).getTime()) {
      return { locked: true, label: "Window closed" };
    }
    return { locked: false, label: "" };
  };

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Examinations</h1>
          <p className="mt-2 text-sm text-slate-500">
            {isAdmin
              ? "Create, edit, publish, and monitor proctored assessments."
              : "Browse published exams, resume active sessions, or review completed results."}
          </p>
        </div>
        {isAdmin && (
          <Link
            to="/create"
            className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700"
          >
            ＋ Create exam
          </Link>
        )}
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or subject..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex gap-2">
          {[
            { key: "all", label: "All" },
            { key: "active", label: isAdmin ? "Published" : "Pending" },
            { key: "secondary", label: isAdmin ? "Drafts" : "Completed" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key as typeof filter)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                filter === tab.key
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-4 text-sm font-medium text-rose-600">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        {filtered.map((e) => {
          const schedule = getScheduleState(e);
          const myAttempt = e.myAttempt;

          return (
            <article
              key={e._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-soft"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                    <BookOpenCheck />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {e.proctoring?.enabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">
                        <ShieldCheck size={12} /> Proctored
                      </span>
                    )}
                    <span
                      className={`h-fit rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                        e.status === "published"
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {e.status}
                    </span>
                  </div>
                </div>

                <small className="mt-5 block font-bold uppercase tracking-widest text-indigo-500">
                  {e.subject}
                </small>
                <h2 className="mt-2 text-xl font-extrabold">{e.title}</h2>
                <p className="mt-2 min-h-10 text-sm text-slate-500">
                  {e.description || "Assessment prepared by your institution."}
                </p>

                <div className="mt-4 flex flex-wrap gap-4 border-t pt-4 text-xs font-semibold text-slate-500">
                  <span>◷ {e.durationMinutes} min</span>
                  <span>{e.questions?.length || 0} questions</span>
                  <span>{e.totalMarks} marks</span>
                  <span>Pass: {e.passingPercentage ?? 50}%</span>
                  {e.negativeMarking > 0 && (
                    <span className="text-rose-600">-{e.negativeMarking} wrong</span>
                  )}
                  {isAdmin && <span>{e.attemptCount ?? 0} submission(s)</span>}
                </div>

                {(e.scheduledStart || e.scheduledEnd) && (
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarClock size={14} className="text-indigo-500" />
                    <span>
                      {e.scheduledStart
                        ? `From ${new Date(e.scheduledStart).toLocaleString()}`
                        : "Open now"}
                      {e.scheduledEnd
                        ? ` · Until ${new Date(e.scheduledEnd).toLocaleString()}`
                        : ""}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {isAdmin ? (
                  <>
                    <button
                      onClick={() => togglePublish(e._id)}
                      className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
                    >
                      {e.status === "published" ? "Unpublish" : "Publish"}
                    </button>
                    <Link
                      to={`/exams/${e._id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Pencil size={14} /> Edit
                    </Link>
                    <button
                      onClick={() => removeExam(e._id, e.title)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2.5 text-sm font-bold text-rose-600 transition hover:bg-rose-50"
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </>
                ) : myAttempt?.status === "submitted" ? (
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                      <CheckCircle2 size={16} /> Completed · {myAttempt.percentage}% (
                      {myAttempt.passed ? "Passed" : "Needs review"})
                    </span>
                    <Link
                      to={`/results/${myAttempt._id}`}
                      className="text-xs font-extrabold text-indigo-700 hover:underline"
                    >
                      View result →
                    </Link>
                  </div>
                ) : schedule.locked ? (
                  <span className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-500">
                    {schedule.label}
                  </span>
                ) : (
                  <Link
                    to={`/exam/${e._id}`}
                    className="inline-block rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
                  >
                    {myAttempt?.status === "in_progress"
                      ? "Resume exam →"
                      : "Start exam →"}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!filtered.length && !error && (
        <p className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 shadow-soft">
          No matching examinations found.
        </p>
      )}
    </>
  );
}
