import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { api, getErrorMessage } from "../lib/api";
import { Exam, ViolationType } from "../types";

interface PreparedQuestion {
  _id: string;
  prompt: string;
  marks: number;
  options: Array<{ originalIndex: number; text: string }>;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function TakeExam() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [exam, setExam] = useState<Exam | null>(null);
  const [preparedQuestions, setPreparedQuestions] = useState<PreparedQuestion[]>([]);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(0);

  const [warningCount, setWarningCount] = useState(0);
  const [trustScore, setTrustScore] = useState(100);
  const [banner, setBanner] = useState("");
  const [needsFullscreen, setNeedsFullscreen] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submittedRef = useRef(false);
  const lastViolationRef = useRef<number>(0);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    api
      .get(`/exams/${id}`)
      .then((res) => {
        const e: Exam = res.data.exam;
        setExam(e);

        const baseQuestions: PreparedQuestion[] = e.questions.map((q) => {
          const opts = q.options.map((text, idx) => ({ originalIndex: idx, text }));
          return {
            _id: q._id || "",
            prompt: q.prompt,
            marks: q.marks,
            options: e.shuffleOptions ? shuffleArray(opts) : opts,
          };
        });
        setPreparedQuestions(e.shuffleQuestions ? shuffleArray(baseQuestions) : baseQuestions);
      })
      .catch((err) => setError(getErrorMessage(err, "Unable to load exam")));
  }, [id]);

  const submitExam = useCallback(
    async (autoSubmitted = false, autoSubmitReason = "") => {
      if (submittedRef.current || !id) return;
      submittedRef.current = true;
      setSubmitting(true);

      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }

      try {
        const payloadAnswers = Object.entries(answersRef.current).map(
          ([questionId, selectedAnswer]) => ({
            questionId,
            selectedAnswer,
          })
        );
        const res = await api.post(`/exams/${id}/submit`, {
          answers: payloadAnswers,
          autoSubmitted,
          autoSubmitReason,
        });
        navigate(`/results/${res.data.attempt._id}`, {
          state: { fresh: res.data.attempt },
          replace: true,
        });
      } catch (err) {
        submittedRef.current = false;
        setSubmitting(false);
        setError(getErrorMessage(err, "Submission failed"));
      }
    },
    [id, navigate]
  );

  const beginSession = async () => {
    if (!exam || !id) return;
    setError("");
    try {
      if (exam.proctoring?.enabled && exam.proctoring?.requireFullscreen) {
        await document.documentElement.requestFullscreen?.().catch(() => {});
      }
      const res = await api.post(`/exams/${id}/start`);
      const { attempt, remainingSeconds } = res.data;

      if (Array.isArray(attempt.draftAnswers)) {
        const restored: Record<string, number> = {};
        for (const item of attempt.draftAnswers) {
          restored[String(item.questionId)] = item.selectedAnswer;
        }
        setAnswers(restored);
      }

      setWarningCount(attempt.warningCount || 0);
      setTrustScore(attempt.trustScore ?? 100);
      setRemaining(remainingSeconds);
      setStarted(true);
    } catch (err: any) {
      const attemptId = err?.response?.data?.attemptId;
      if (attemptId) {
        navigate(`/results/${attemptId}`, { replace: true });
        return;
      }
      setError(getErrorMessage(err, "Could not start exam"));
    }
  };

  // Countdown + automatic submission when remaining hits 0.
  useEffect(() => {
    if (!started) return;
    if (remaining <= 0) {
      submitExam(true, "Time expired");
      return;
    }
    const timer = setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [started, remaining, submitExam]);

  // Debounced auto-save of draft answers while taking the exam.
  useEffect(() => {
    if (!started || !id || submittedRef.current) return;
    const handle = setTimeout(() => {
      const payload = Object.entries(answers).map(([questionId, selectedAnswer]) => ({
        questionId,
        selectedAnswer,
      }));
      api.patch(`/exams/${id}/progress`, { answers: payload }).catch(() => {});
    }, 600);
    return () => clearTimeout(handle);
  }, [answers, started, id]);

  // Proctoring violation logger & browser listeners.
  const recordViolation = useCallback(
    async (type: ViolationType, details: string) => {
      if (!started || !exam?.proctoring?.enabled || submittedRef.current || !id) return;
      const now = Date.now();
      if (now - lastViolationRef.current < 1500) return;
      lastViolationRef.current = now;

      setBanner(`Proctoring warning: ${details}`);
      try {
        const res = await api.post(`/exams/${id}/violations`, { type, details });
        setWarningCount(res.data.warningCount);
        setTrustScore(res.data.trustScore);
        if (res.data.shouldAutoSubmit) {
          submitExam(true, "Proctoring warning limit exceeded");
        }
      } catch {
        // Keep exam running even if transient logging fails.
      }
    },
    [started, exam, id, submitExam]
  );

  useEffect(() => {
    if (!started || !exam?.proctoring?.enabled) return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        recordViolation("tab_switch", "Switched browser tab or minimized window");
      }
    };

    const onWindowBlur = () => {
      recordViolation("window_blur", "Moved focus outside the exam window");
    };

    const onFullscreenChange = () => {
      if (exam.proctoring.requireFullscreen && !document.fullscreenElement && !submittedRef.current) {
        setNeedsFullscreen(true);
        recordViolation("fullscreen_exit", "Exited required fullscreen mode");
      } else {
        setNeedsFullscreen(false);
      }
    };

    const onCopyPaste = (e: Event) => {
      if (!exam.proctoring.blockCopyPaste) return;
      e.preventDefault();
      recordViolation("copy_paste", `Blocked ${e.type} action during exam`);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const devtoolsShortcut =
        e.key === "F12" ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && key === "u");

      if (devtoolsShortcut) {
        e.preventDefault();
        recordViolation("devtools", "Blocked developer tools / view-source shortcut");
        return;
      }

      if (exam.proctoring.blockCopyPaste && (e.ctrlKey || e.metaKey) && ["c", "v", "x"].includes(key)) {
        e.preventDefault();
        recordViolation("copy_paste", "Blocked clipboard keyboard shortcut");
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("copy", onCopyPaste);
    document.addEventListener("cut", onCopyPaste);
    document.addEventListener("paste", onCopyPaste);
    document.addEventListener("contextmenu", onCopyPaste);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("copy", onCopyPaste);
      document.removeEventListener("cut", onCopyPaste);
      document.removeEventListener("paste", onCopyPaste);
      document.removeEventListener("contextmenu", onCopyPaste);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [started, exam, recordViolation]);

  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-soft">
        <p className="font-semibold text-rose-600">{error}</p>
        <button
          onClick={() => navigate("/exams")}
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white"
        >
          Back to examinations
        </button>
      </div>
    );
  }

  if (!exam) return <p className="text-sm font-semibold text-slate-500">Loading examination…</p>;

  if (!started) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-100 bg-white p-8 shadow-soft">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700">
          <ShieldCheck size={14} /> ExamGuard Pre-Exam Briefing
        </div>
        <h1 className="mt-4 text-3xl font-extrabold">{exam.title}</h1>
        <p className="mt-2 text-sm text-slate-500">{exam.description}</p>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-5 text-sm sm:grid-cols-4">
          <div>
            <small className="text-xs text-slate-400">Duration</small>
            <b className="block">{exam.durationMinutes} min</b>
          </div>
          <div>
            <small className="text-xs text-slate-400">Questions</small>
            <b className="block">{exam.questions.length}</b>
          </div>
          <div>
            <small className="text-xs text-slate-400">Passing</small>
            <b className="block">{exam.passingPercentage ?? 50}%</b>
          </div>
          <div>
            <small className="text-xs text-slate-400">Negative Marking</small>
            <b className="block">{exam.negativeMarking ? `-${exam.negativeMarking}` : "None"}</b>
          </div>
        </div>

        {exam.proctoring?.enabled && (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-amber-900">
            <b className="flex items-center gap-2">
              <ShieldAlert size={17} /> Proctoring Rules Enforced
            </b>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5">
              {exam.proctoring.requireFullscreen && (
                <li>Fullscreen mode is mandatory throughout the exam.</li>
              )}
              <li>Do not switch tabs, minimize, or click outside the exam window.</li>
              {exam.proctoring.blockCopyPaste && (
                <li>Copy, paste, right-click, and developer tools shortcuts are blocked.</li>
              )}
              <li>
                Exceeding <b>{exam.proctoring.maxWarnings} warning(s)</b> will automatically submit
                your assessment.
              </li>
            </ul>
          </div>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            onClick={beginSession}
            className="rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700"
          >
            {exam.myAttempt?.status === "in_progress"
              ? "Resume Proctored Exam →"
              : "Start Proctored Exam →"}
          </button>
          <button
            onClick={() => navigate("/exams")}
            className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const activeQ = preparedQuestions[currentIdx];

  return (
    <div className="mx-auto max-w-6xl select-none">
      {needsFullscreen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/80 p-4 backdrop-blur-sm">
          <div className="max-w-md rounded-2xl bg-white p-7 text-center shadow-2xl">
            <AlertTriangle className="mx-auto text-amber-500" size={36} />
            <h2 className="mt-3 text-xl font-extrabold">Fullscreen Required</h2>
            <p className="mt-2 text-sm text-slate-500">
              Exiting fullscreen was logged as a proctoring warning. Return to fullscreen to continue.
            </p>
            <button
              onClick={() => {
                document.documentElement
                  .requestFullscreen?.()
                  .then(() => setNeedsFullscreen(false))
                  .catch(() => {});
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white"
            >
              <Maximize2 size={16} /> Return to Fullscreen
            </button>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-soft">
        <div>
          <small className="font-bold uppercase tracking-widest text-indigo-600">
            {exam.subject}
          </small>
          <h1 className="mt-1 text-xl font-extrabold">{exam.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {exam.proctoring?.enabled && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
                warningCount > 0
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
              }`}
            >
              <div>
                Warnings: {warningCount}/{exam.proctoring.maxWarnings}
              </div>
              <div className="text-[11px] opacity-80">Trust Score: {trustScore}%</div>
            </div>
          )}

          <div
            className={`rounded-xl px-5 py-2.5 text-white ${
              remaining <= 60 ? "bg-rose-600 animate-pulse" : "bg-[#111d42]"
            }`}
          >
            <small className="block text-[10px] uppercase tracking-wider text-indigo-200">
              Time Remaining
            </small>
            <div className="text-xl font-extrabold tabular-nums">
              {String(Math.floor(remaining / 60)).padStart(2, "0")}:
              {String(remaining % 60).padStart(2, "0")}
            </div>
          </div>
        </div>
      </div>

      {banner && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} /> {banner}
          </span>
          <button onClick={() => setBanner("")} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        {activeQ && (
          <div className="rounded-2xl border border-slate-100 bg-white p-7 shadow-soft">
            <div className="mb-4 flex justify-between text-xs font-bold text-slate-400">
              <span>
                QUESTION {currentIdx + 1} OF {preparedQuestions.length}
              </span>
              <span>{activeQ.marks} MARK(S)</span>
            </div>

            <h2 className="text-xl font-bold leading-relaxed">{activeQ.prompt}</h2>

            <div className="mt-6 grid gap-3">
              {activeQ.options.map((opt, optIdx) => {
                const selected = answers[activeQ._id] === opt.originalIndex;
                return (
                  <button
                    key={opt.originalIndex}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [activeQ._id]: opt.originalIndex }))
                    }
                    className={`flex items-center justify-between rounded-xl border p-4 text-left text-sm font-semibold transition ${
                      selected
                        ? "border-indigo-500 bg-indigo-50 text-indigo-800 shadow-sm"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span>
                      <b className="mr-3">{String.fromCharCode(65 + optIdx)}.</b>
                      {opt.text}
                    </span>
                    {selected && <CheckCircle2 size={17} className="text-indigo-600" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-40"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  disabled={currentIdx === preparedQuestions.length - 1}
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(preparedQuestions.length - 1, i + 1))
                  }
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-40"
                >
                  Next →
                </button>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => submitExam(false)}
                className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? "Submitting…" : "Submit examination"}
              </button>
            </div>
          </div>
        )}

        <aside className="h-fit rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
          <h3 className="text-sm font-extrabold">Question Palette</h3>
          <p className="mt-1 text-xs text-slate-400">
            {answeredCount} of {preparedQuestions.length} answered
          </p>

          <div className="mt-4 grid grid-cols-5 gap-2">
            {preparedQuestions.map((q, idx) => {
              const isAnswered = answers[q._id] !== undefined;
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q._id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-10 rounded-xl text-xs font-extrabold transition ${
                    isCurrent
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : isAnswered
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="mt-5 space-y-1.5 border-t pt-4 text-[11px] font-semibold text-slate-500">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-indigo-600" /> Current
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-emerald-200" /> Answered
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-slate-200" /> Unanswered
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
