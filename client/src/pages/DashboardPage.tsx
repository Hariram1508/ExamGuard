import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  ChartNoAxesCombined,
  ClipboardList,
  Clock3,
  Trophy,
  Users,
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";

interface TrendDay {
  date: string;
  label: string;
  count: number;
}

interface SubjectStat {
  subject: string;
  avgScore: number;
  attempts: number;
}

interface LeaderRow {
  name: string;
  email: string;
  avgScore: number;
  attempts: number;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>({});
  const [trend, setTrend] = useState<TrendDay[]>([]);
  const [subjects, setSubjects] = useState<SubjectStat[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderRow[]>([]);

  useEffect(() => {
    api
      .get("/dashboard/stats")
      .then((res) => {
        setStats(res.data.stats || {});
        setTrend(res.data.trend || []);
        setSubjects(res.data.subjects || []);
        setLeaderboard(res.data.leaderboard || []);
      })
      .catch(() => {});
  }, []);

  const isAdmin = user?.role === "admin";
  const maxTrend = Math.max(1, ...trend.map((d) => d.count));

  const cards = isAdmin
    ? [
        {
          label: "Students",
          value: stats.students ?? "—",
          desc: "Registered learners",
          Icon: Users,
          accent: "bg-indigo-50 text-indigo-600",
        },
        {
          label: "Examinations",
          value: stats.exams ?? "—",
          desc: "Total assessments",
          Icon: ClipboardList,
          accent: "bg-sky-50 text-sky-600",
        },
        {
          label: "Avg. Score / Pass",
          value: `${stats.average ?? 0}%`,
          desc: `${stats.passRate ?? 0}% pass rate · ${stats.attempts ?? 0} attempts`,
          Icon: ChartNoAxesCombined,
          accent: "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Flagged Attempts",
          value: stats.flaggedAttempts ?? 0,
          desc: "Proctoring warnings logged",
          Icon: AlertTriangle,
          accent:
            (stats.flaggedAttempts ?? 0) > 0
              ? "bg-amber-50 text-amber-600"
              : "bg-slate-100 text-slate-500",
        },
      ]
    : [
        {
          label: "Available exams",
          value: stats.available ?? "—",
          desc: "Published & ready",
          Icon: ClipboardList,
          accent: "bg-indigo-50 text-indigo-600",
        },
        {
          label: "Completed attempts",
          value: stats.attempts ?? "—",
          desc: "Submissions recorded",
          Icon: Award,
          accent: "bg-sky-50 text-sky-600",
        },
        {
          label: "Average score",
          value: `${stats.average ?? 0}%`,
          desc: "Across completed exams",
          Icon: ChartNoAxesCombined,
          accent: "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Pass rate",
          value: `${stats.passRate ?? 0}%`,
          desc: "Exams passed",
          Icon: BookOpenCheck,
          accent: "bg-violet-50 text-violet-600",
        },
      ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-indigo-600">
            Good to see you, {user?.name.split(" ")[0]} 👋
          </p>
          <h1 className="mt-2 text-3xl font-extrabold">Your overview</h1>
          <p className="mt-2 text-sm text-slate-500">
            Live metrics pulled directly from completed assessments.
          </p>
        </div>
        {isAdmin && (stats.flaggedAttempts ?? 0) > 0 && (
          <Link
            to="/attempts?flagged=true"
            className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
          >
            <AlertTriangle size={15} /> Review {stats.flaggedAttempts} flagged attempt(s)
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, desc, Icon, accent }) => (
          <div
            className="rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            key={label}
          >
            <div className={`grid h-11 w-11 place-items-center rounded-xl ${accent}`}>
              <Icon size={20} />
            </div>
            <div className="mt-5 text-3xl font-extrabold">{value}</div>
            <b className="text-sm">{label}</b>
            <p className="mt-1 text-xs text-slate-400">{desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-7 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold">7-Day submission trend</h2>
              <p className="mt-1 text-xs text-slate-400">Real completed attempts per day</p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-600">
              {trend.reduce((s, d) => s + d.count, 0)} this week
            </span>
          </div>
          <div className="mt-7 flex h-48 items-end gap-3">
            {trend.map((d, i) => {
              const heightPct = d.count > 0 ? Math.max(12, Math.round((d.count / maxTrend) * 100)) : 4;
              const isToday = i === trend.length - 1;
              return (
                <div key={d.date} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-500">{d.count}</span>
                  <div className="flex h-36 w-full items-end rounded-lg bg-slate-50 p-1">
                    <div
                      title={`${d.date}: ${d.count} submission(s)`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-md transition-all ${
                        d.count === 0
                          ? "bg-slate-200"
                          : isToday
                          ? "bg-indigo-600"
                          : "bg-indigo-300"
                      }`}
                    />
                  </div>
                  <small className="font-semibold text-slate-400">{d.label}</small>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#182653] to-[#354a91] p-6 text-white">
          <Clock3 className="text-indigo-200" />
          <h2 className="mt-5 text-2xl font-extrabold">
            {isAdmin ? "Manage assessments" : "Ready for a challenge?"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-indigo-100">
            {isAdmin
              ? "Create proctored exams, configure negative marking, bulk import questions, and monitor integrity logs."
              : "Take timed exams in fullscreen mode and review detailed explanations & downloadable certificates after submission."}
          </p>
          <Link
            to={isAdmin ? "/create" : "/exams"}
            className="mt-7 inline-block rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-indigo-700 hover:bg-indigo-50"
          >
            {isAdmin ? "＋ Create examination" : "Explore examinations →"}
          </Link>
        </div>
      </div>

      {isAdmin && (
        <div className="mt-7 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-soft">
            <h2 className="text-lg font-extrabold">Subject-wise performance</h2>
            <p className="mt-1 text-xs text-slate-400">Average score across subjects</p>
            <div className="mt-5 space-y-4">
              {subjects.map((s) => (
                <div key={s.subject}>
                  <div className="mb-1 flex justify-between text-xs font-bold">
                    <span>{s.subject}</span>
                    <span className="text-indigo-600">
                      {s.avgScore}% ({s.attempts} attempts)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${s.avgScore}%` }}
                    />
                  </div>
                </div>
              ))}
              {!subjects.length && (
                <p className="py-6 text-center text-xs text-slate-400">
                  No completed attempts yet.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Trophy size={18} className="text-amber-500" /> Top students leaderboard
            </h2>
            <p className="mt-1 text-xs text-slate-400">Ranked by average percentage</p>
            <div className="mt-5 divide-y divide-slate-100">
              {leaderboard.map((row, idx) => (
                <div key={row.email} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-xs font-extrabold text-indigo-600">
                      #{idx + 1}
                    </span>
                    <div>
                      <b className="block text-sm">{row.name}</b>
                      <small className="text-slate-400">
                        {row.attempts} exam(s) completed
                      </small>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700">
                    {row.avgScore}%
                  </span>
                </div>
              ))}
              {!leaderboard.length && (
                <p className="py-6 text-center text-xs text-slate-400">
                  Leaderboard will appear after students submit exams.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
