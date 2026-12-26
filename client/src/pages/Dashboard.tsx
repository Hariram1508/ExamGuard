import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  ChartNoAxesCombined,
  ClipboardList,
  Clock3,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { DashboardStats } from "../types";

export function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({});

  useEffect(() => {
    api
      .get("/dashboard/stats")
      .then((res) => setStats(res.data.stats))
      .catch(() => {});
  }, []);

  const isAdmin = user?.role === "admin";

  const cards = isAdmin
    ? [
        {
          label: "Students",
          value: stats.students ?? "—",
          desc: "Registered learners",
          Icon: Users,
          tone: "bg-indigo-50 text-indigo-600",
        },
        {
          label: "Examinations",
          value: stats.exams ?? "—",
          desc: "Created assessments",
          Icon: ClipboardList,
          tone: "bg-sky-50 text-sky-600",
        },
        {
          label: "Submissions",
          value: stats.attempts ?? "—",
          desc: `${stats.passRate ?? 0}% overall pass rate`,
          Icon: BookOpenCheck,
          tone: "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Flagged Attempts",
          value: stats.flaggedAttempts ?? 0,
          desc: `Avg score ${stats.average ?? 0}%`,
          Icon: AlertTriangle,
          tone: "bg-amber-50 text-amber-600",
        },
      ]
    : [
        {
          label: "Available exams",
          value: stats.available ?? "—",
          desc: "Published assessments",
          Icon: ClipboardList,
          tone: "bg-indigo-50 text-indigo-600",
        },
        {
          label: "Completed",
          value: stats.attempts ?? "—",
          desc: `${stats.passed ?? 0} passed`,
          Icon: Award,
          tone: "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Average score",
          value: `${stats.average ?? 0}%`,
          desc: "Across all submissions",
          Icon: ChartNoAxesCombined,
          tone: "bg-sky-50 text-sky-600",
        },
        {
          label: "Integrity Trust",
          value: `${stats.avgTrustScore ?? 100}%`,
          desc: "Proctoring reliability score",
          Icon: ShieldCheck,
          tone: "bg-violet-50 text-violet-600",
        },
      ];

  const trend = stats.dailyTrend || [];
  const maxDailyCount = Math.max(1, ...trend.map((d) => d.count));
  const subjects = stats.subjectBreakdown || [];

  return (
    <>
      <div className="mb-8">
        <p className="text-sm font-bold text-indigo-600">
          Good to see you, {user?.name.split(" ")[0]} 👋
        </p>
        <h1 className="mt-2 text-3xl font-extrabold">Your overview</h1>
        <p className="mt-2 text-sm text-slate-500">
          Live metrics, 7-day submission activity, and proctoring health.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, desc, Icon, tone }) => (
          <div
            className="rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            key={label}
          >
            <div className={`grid h-11 w-11 place-items-center rounded-xl ${tone}`}>
              <Icon size={20} />
            </div>
            <div className="mt-5 text-3xl font-extrabold">{value}</div>
            <b className="text-sm">{label}</b>
            <p className="mt-1 text-xs text-slate-400">{desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-7 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold">7-day assessment activity</h2>
              <p className="mt-1 text-xs text-slate-400">
                Real submission volume over the last 7 days
              </p>
            </div>
            <span className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-600">
              Live DB
            </span>
          </div>

          <div className="mt-7 flex h-48 items-end gap-3">
            {trend.length ? (
              trend.map((day, idx) => {
                const heightPct = day.count ? Math.max(14, Math.round((day.count / maxDailyCount) * 100)) : 6;
                const isToday = idx === trend.length - 1;
                return (
                  <div
                    key={day.key}
                    className="group relative flex flex-1 flex-col items-center gap-2"
                  >
                    <div className="pointer-events-none absolute -top-8 hidden rounded-md bg-slate-900 px-2 py-1 text-[10px] font-bold text-white group-hover:block whitespace-nowrap">
                      {day.count} attempt(s) · {day.avgScore}% avg
                    </div>
                    <div className="flex h-36 w-full items-end rounded-lg bg-slate-50 p-1">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-md transition-all ${
                          day.count === 0
                            ? "bg-slate-200"
                            : isToday
                              ? "bg-indigo-600"
                              : "bg-indigo-300 group-hover:bg-indigo-500"
                        }`}
                      />
                    </div>
                    <small className="font-semibold text-slate-400">{day.label}</small>
                  </div>
                );
              })
            ) : (
              <div className="grid h-36 w-full place-items-center text-xs text-slate-400">
                No recent submissions yet.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#182653] to-[#354a91] p-6 text-white shadow-soft">
          <Clock3 className="text-indigo-200" />
          <h2 className="mt-5 text-2xl font-extrabold">
            {isAdmin ? "Manage assessments" : "Ready for a challenge?"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-indigo-100">
            {isAdmin
              ? "Build timed exams with proctoring rules, negative marking, and instant analytics."
              : "Explore published exams, stay focused under ExamGuard proctoring, and earn verified certificates."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={isAdmin ? "/create" : "/exams"}
              className="inline-block rounded-xl bg-white px-4 py-3 text-sm font-extrabold text-indigo-700 transition hover:bg-indigo-50"
            >
              {isAdmin ? "Create new exam →" : "Explore examinations →"}
            </Link>
            {isAdmin && (
              <Link
                to="/attempts"
                className="inline-block rounded-xl border border-white/25 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Review attempts
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
          <h2 className="text-lg font-extrabold">Subject performance</h2>
          <p className="mt-1 text-xs text-slate-400">Average percentage by subject</p>
          <div className="mt-5 space-y-4">
            {subjects.length ? (
              subjects.map((sub) => (
                <div key={sub.subject}>
                  <div className="mb-1.5 flex justify-between text-xs font-bold">
                    <span>{sub.subject}</span>
                    <span className="text-indigo-600">
                      {sub.avgScore}% ({sub.attempts} attempts)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${Math.min(100, sub.avgScore)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-slate-400">
                Complete assessments to unlock subject breakdowns.
              </p>
            )}
          </div>
        </div>

        {isAdmin && (
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h2 className="text-lg font-extrabold">Recent proctoring alerts</h2>
            <p className="mt-1 text-xs text-slate-400">
              Latest submissions with recorded integrity warnings
            </p>
            <div className="mt-4 divide-y divide-slate-100">
              {stats.recentFlagged?.length ? (
                stats.recentFlagged.map((a) => (
                  <Link
                    key={a._id}
                    to={`/results/${a._id}`}
                    className="flex items-center justify-between py-3 transition hover:bg-slate-50 rounded-lg px-2"
                  >
                    <div>
                      <b className="text-sm">{a.student?.name}</b>
                      <p className="text-xs text-slate-400">
                        {(a.exam as { title?: string })?.title}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                      {a.warningCount} warning(s) · Trust {a.trustScore}%
                    </span>
                  </Link>
                ))
              ) : (
                <p className="py-8 text-center text-sm text-slate-400">
                  No proctoring alerts recorded yet.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
