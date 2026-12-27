import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpenCheck, ShieldCheck } from "lucide-react";
import api, { API_URL } from "../api";
import { useAuth } from "../context/AuthContext";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const [resetMode, setResetMode] = useState<"none" | "request" | "verify">("none");
  const [resetCode, setResetCode] = useState("");
  const [devCode, setDevCode] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (resetMode === "request") {
        const res = await api.post("/auth/forgot-password", { email });
        setInfo(res.data.message);
        if (res.data.devResetToken) setDevCode(res.data.devResetToken);
        setResetMode("verify");
        return;
      }
      if (resetMode === "verify") {
        const res = await api.post("/auth/reset-password", {
          email,
          token: resetCode,
          newPassword: password,
        });
        setInfo(res.data.message);
        setResetMode("none");
        setPassword("");
        setResetCode("");
        setDevCode("");
        return;
      }
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      navigate("/dashboard");
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          `Cannot reach the server (${API_URL}). Check that the backend is running and CORS allows this site.`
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
            Live proctoring, AI question generation, descriptive grading, webcam snapshots, and
            instant study insights.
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
            {resetMode !== "none"
              ? "Account recovery"
              : mode === "login"
              ? "Welcome back"
              : "Get started"}
          </div>
          <h2 className="mt-2 text-3xl font-extrabold">
            {resetMode === "request"
              ? "Reset your password"
              : resetMode === "verify"
              ? "Enter reset code"
              : mode === "login"
              ? "Sign in to your account"
              : "Create your account"}
          </h2>

          {mode === "register" && resetMode === "none" && (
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

          {resetMode === "verify" && (
            <label className="mt-5 block text-sm font-bold">
              6-character reset code
              <input
                className="field uppercase"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                required
              />
            </label>
          )}

          {resetMode !== "request" && (
            <label className="mt-5 block text-sm font-bold">
              {resetMode === "verify" ? "New password" : "Password"}
              <input
                className="field"
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
          )}

          {mode === "login" && resetMode === "none" && (
            <div className="mt-2 text-right">
              <button
                type="button"
                onClick={() => {
                  setResetMode("request");
                  setError("");
                  setInfo("");
                }}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {devCode && (
            <p className="mt-3 rounded-xl bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800">
              Dev Reset Code: <code>{devCode}</code>
            </p>
          )}
          {info && (
            <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700">
              {info}
            </p>
          )}
          {error && (
            <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
              {error}
            </p>
          )}

          <button
            disabled={busy}
            className="mt-7 w-full rounded-xl bg-indigo-600 py-3.5 font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy
              ? "Please wait…"
              : resetMode === "request"
              ? "Send reset code"
              : resetMode === "verify"
              ? "Reset password"
              : mode === "login"
              ? "Sign in →"
              : "Create account →"}
          </button>

          {resetMode !== "none" ? (
            <p className="mt-5 text-center text-sm">
              <button
                type="button"
                onClick={() => setResetMode("none")}
                className="font-bold text-indigo-600 hover:underline"
              >
                ← Back to sign in
              </button>
            </p>
          ) : (
            <p className="mt-6 text-center text-sm text-slate-500">
              {mode === "login" ? "New to ExamGuard?" : "Already registered?"}{" "}
              <Link
                className="font-bold text-indigo-600 hover:underline"
                to={mode === "login" ? "/register" : "/login"}
              >
                {mode === "login" ? "Create account" : "Sign in"}
              </Link>
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
