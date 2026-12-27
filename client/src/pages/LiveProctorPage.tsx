import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  AlertTriangle,
  Radio,
  Send,
  ShieldCheck,
  StopCircle,
  Users,
} from "lucide-react";
import { createExamSocket } from "../socket";

interface LiveSession {
  socketId: string;
  attemptId: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  answeredCount: number;
  totalQuestions: number;
  currentQuestion: number;
  violationCount: number;
  trustScore: number;
  lastActiveAt: string;
}

interface ViolationAlert {
  attemptId: string;
  examId: string;
  studentName: string;
  type: string;
  message: string;
  violationCount: number;
  trustScore: number;
  occurredAt: string;
}

export function LiveProctorPage() {
  const [connected, setConnected] = useState(false);
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [alerts, setAlerts] = useState<ViolationAlert[]>([]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = createExamSocket();
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("proctor:join");
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("proctor:sessions", (list: LiveSession[]) => {
      setSessions(list);
    });

    socket.on("proctor:violation", (alert: ViolationAlert) => {
      setAlerts((prev) => [alert, ...prev].slice(0, 30));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const sendWarning = (session: LiveSession) => {
    const msg = window.prompt(
      `Send live warning message to ${session.studentName}:`,
      "Please stay on the exam window and avoid switching tabs."
    );
    if (!msg) return;
    socketRef.current?.emit("proctor:warn", { attemptId: session.attemptId, message: msg });
  };

  const forceSubmit = (session: LiveSession) => {
    if (
      !window.confirm(
        `Force submit "${session.examTitle}" for ${session.studentName}? Their current auto-saved answers will be graded immediately.`
      )
    ) {
      return;
    }
    socketRef.current?.emit("proctor:force-submit", { attemptId: session.attemptId });
  };

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold">
            <Radio className={connected ? "text-emerald-500 animate-pulse" : "text-slate-400"} />
            Live Proctor Monitor
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Real-time Socket.IO command center — track progress, catch violations instantly, warn or
            force-submit active sessions.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${
            connected
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-600"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
            }`}
          />
          {connected ? `Live · ${sessions.length} active` : "Disconnected"}
        </span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        {/* Active Students Panel */}
        <div className="rounded-2xl bg-white p-6 shadow-soft">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Users size={18} className="text-indigo-600" /> Active Students ({sessions.length})
            </h2>
          </div>

          <div className="space-y-4">
            {sessions.map((s) => {
              const progressPct = s.totalQuestions
                ? Math.round((s.answeredCount / s.totalQuestions) * 100)
                : 0;
              return (
                <div
                  key={s.attemptId}
                  className={`rounded-2xl border p-4 transition ${
                    s.violationCount > 0
                      ? "border-amber-300 bg-amber-50/40"
                      : "border-slate-100 bg-slate-50/50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <b className="text-base text-slate-900">{s.studentName}</b>
                      <p className="text-xs text-slate-500">
                        {s.studentEmail} · <span className="font-semibold">{s.examTitle}</span>
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                        s.violationCount === 0
                          ? "bg-emerald-50 text-emerald-700"
                          : s.trustScore >= 60
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {s.violationCount === 0 ? (
                        <ShieldCheck size={13} />
                      ) : (
                        <AlertTriangle size={13} />
                      )}
                      Trust {s.trustScore}% · {s.violationCount} warn
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs font-bold text-slate-600">
                      <span>
                        Progress: {s.answeredCount}/{s.totalQuestions} answered (Q{s.currentQuestion})
                      </span>
                      <span>{progressPct}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => sendWarning(s)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600"
                    >
                      <Send size={13} /> Send Warning
                    </button>
                    <button
                      onClick={() => forceSubmit(s)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      <StopCircle size={13} /> Force Submit
                    </button>
                  </div>
                </div>
              );
            })}

            {!sessions.length && (
              <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-400">
                No students are actively taking an exam right now. Open a student account in another
                browser window and start an exam to see live monitoring in action!
              </div>
            )}
          </div>
        </div>

        {/* Live Violation Feed */}
        <div className="rounded-2xl bg-white p-6 shadow-soft">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <AlertTriangle size={18} className="text-rose-500" /> Live Violation Feed
            </h2>
            {alerts.length > 0 && (
              <button
                onClick={() => setAlerts([])}
                className="text-xs font-bold text-slate-400 hover:text-indigo-600"
              >
                Clear
              </button>
            )}
          </div>

          <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
            {alerts.map((a, idx) => (
              <div
                key={`${a.attemptId}-${idx}`}
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-rose-800">
                  <span>{a.studentName}</span>
                  <span className="uppercase">{a.type.replace("_", " ")}</span>
                </div>
                <p className="mt-1 text-rose-700">{a.message}</p>
                <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-rose-500">
                  <span>
                    Warnings: {a.violationCount} · Trust {a.trustScore}%
                  </span>
                  <span>{new Date(a.occurredAt).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
            {!alerts.length && (
              <p className="py-10 text-center text-xs text-slate-400">
                Zero live violations received in this session.
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
