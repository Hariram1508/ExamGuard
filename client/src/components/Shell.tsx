import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpenCheck,
  ChartNoAxesCombined,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Moon,
  PlusCircle,
  Radio,
  ShieldCheck,
  Sun,
  UserCircle,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem("eg_theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("eg_theme", dark ? "dark" : "light");
  }, [dark]);

  const links = [
    { to: "/dashboard", label: "Overview", Icon: LayoutDashboard },
    { to: "/exams", label: "Examinations", Icon: ClipboardList },
    ...(user?.role === "student"
      ? [{ to: "/results", label: "My results", Icon: ChartNoAxesCombined }]
      : []),
    ...(user?.role === "admin"
      ? [
          { to: "/live", label: "Live monitor", Icon: Radio },
          { to: "/create", label: "Create exam", Icon: PlusCircle },
          { to: "/grading", label: "Grading queue", Icon: ClipboardCheck },
          { to: "/attempts", label: "All attempts", Icon: Users },
        ]
      : []),
    { to: "/profile", label: "Profile", Icon: UserCircle },
  ];

  const isActive = (to: string) =>
    location.pathname === to || (to === "/results" && location.pathname.startsWith("/results/"));

  return (
    <div className="min-h-screen md:flex">
      <aside className="no-print bg-[#111d42] p-5 text-white md:fixed md:inset-y-0 md:w-64">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500 shadow-lg shadow-indigo-900/40">
            <BookOpenCheck size={20} />
          </div>
          <div>
            <b className="text-lg tracking-tight">ExamGuard</b>
            <div className="text-[10px] uppercase tracking-widest text-indigo-200">
              Proctored Suite
            </div>
          </div>
        </div>

        <div className="mb-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Workspace
        </div>
        <nav className="flex gap-2 overflow-auto md:block">
          {links.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              className={`mb-1 flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                isActive(to)
                  ? "bg-indigo-500 text-white shadow-md shadow-indigo-950/30"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-6 hidden rounded-2xl border border-white/10 bg-white/5 p-4 md:block">
          <ShieldCheck className="mb-2 text-emerald-300" size={20} />
          <b className="text-sm">Integrity Enabled</b>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Live proctoring, HttpOnly cookies, auto-save &amp; AI study insights.
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 md:absolute md:bottom-5 md:left-5 md:right-5">
          <div className="min-w-0">
            <b className="block truncate text-sm">{user?.name}</b>
            <small className="capitalize text-slate-400">{user?.role}</small>
          </div>
          <button
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
            title="Sign out"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="min-h-screen w-full p-5 md:ml-64 md:p-9">
        <header className="no-print mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <small className="font-extrabold uppercase tracking-widest text-indigo-500">
              ExamGuard workspace
            </small>
            <p className="text-sm text-slate-500">
              Your learning, proctoring and assessment command center
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDark((d) => !d)}
              title="Toggle theme"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 shadow-sm hover:bg-slate-50"
            >
              {dark ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} />}
              {dark ? "Light" : "Dark"}
            </button>
            <span className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-emerald-600 shadow-sm">
              ● System online
            </span>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
