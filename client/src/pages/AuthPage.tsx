import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpenCheck, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      navigate("/dashboard");
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Cannot reach the server (http://localhost:5000). Make sure the backend is running."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[#111d42] p-14 text-white lg:flex">
        <b className="flex items-center gap-3 text-xl">
          <BookOpenCheck /> ExamGuard
        </b>
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs text-indigo-200">
            <ShieldCheck size={14} /> Proctored Assessment Suite
          </span>
          <h1 className="mt-8 text-5xl font-extrabold leading-tight">
            Make every
            <br />
            <span className="text-indigo-300">answer count.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-slate-300">
            Server-synced timers, fullscreen anti-cheat protection, instant review explanations,
            and real-time analytics.
          </p>
        </div>
        <small className="text-slate-400">© 2026 ExamGuard Learning Systems</small>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 text-xl font-extrabold lg:hidden">
            <BookOpenCheck className="text-indigo-600" /> ExamGuard
          </div>
          <div className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
            {mode === "login" ? "Welcome back" : "Get started"}
          </div>
          <h2 className="mt-2 text-3xl font-extrabold">
            {mode === "login" ? "Sign in to your account" : "Create your account"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Your learning and proctored assessment command center.
          </p>

          {mode === "register" && (
            <label className="mt-7 block text-sm font-bold">
              Full name
              <input
                className="field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </label>
          )}
          <label className="mt-6 block text-sm font-bold">
            Email address
            <input
              className="field"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="mt-5 block text-sm font-bold">
            Password
            <input
              className="field"
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          {error && (
            <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
              {error}
            </p>
          )}

          <button
            disabled={busy}
            className="mt-7 w-full rounded-xl bg-indigo-600 py-3.5 font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? "Please wait…" : mode === "login" ? "Sign in →" : "Create account →"}
          </button>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === "login" ? "New to ExamGuard?" : "Already registered?"}{" "}
            <Link
              className="font-bold text-indigo-600 hover:underline"
              to={mode === "login" ? "/register" : "/login"}
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </Link>
          </p>
        </form>
      </section>
    </div>
  );
}
