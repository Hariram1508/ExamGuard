import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { Socket } from "socket.io-client";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flag,
  Maximize2,
  Save,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import api from "../api";
import { createExamSocket } from "../socket";

interface PreparedOption {
  text: string;
  originalIndex: number;
}

interface PreparedQuestion {
  _id: string;
  type?: "mcq" | "descriptive";
  prompt: string;
  marks: number;
  options: PreparedOption[];
}

interface ActiveExam {
  _id: string;
  title: string;
  description?: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  passPercentage: number;
  negativeMarking: number;
  requireFullscreen: boolean;
  requireWebcam: boolean;
  maxViolations: number;
  questions: PreparedQuestion[];
}

export function TakeExamPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<any>(null);
  const [exam, setExam] = useState<ActiveExam | null>(null);
  const [attemptId, setAttemptId] = useState<string>("");
  const [expiresAt, setExpiresAt] = useState<number>(0);
  const [remaining, setRemaining] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  const [violationCount, setViolationCount] = useState(0);
  const [trustScore, setTrustScore] = useState(100);
  const [warningToast, setWarningToast] = useState("");
  const [proctorAlert, setProctorAlert] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [showConfirm, setShowConfirm] = useState(false);

  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState("");
  const [snapshotCount, setSnapshotCount] = useState(0);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submittedRef = useRef(false);
  const answersRef = useRef<Record<string, number>>({});
  const textAnswersRef = useRef<Record<string, string>>({});
  const lastBlurRef = useRef(0);
  const socketRef = useRef<Socket | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    textAnswersRef.current = textAnswers;
  }, [textAnswers]);

  // Cleanup camera & socket on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Load exam preview before starting
  useEffect(() => {
    api
      .get(`/exams/${id}`)
      .then((res) => setPreview(res.data.exam))
      .catch((err) => setError(err.response?.data?.message || "Unable to load exam"));
  }, [id]);

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setWebcamActive(false);
  };

  const captureSnapshot = useCallback(
    async (trigger: "exam_start" | "periodic" | "violation") => {
      const video = videoRef.current;
      if (!video || !streamRef.current || video.readyState < 2 || submittedRef.current) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 240;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL("image/jpeg", 0.55);
        const res = await api.post(`/exams/${id}/snapshots`, { imageData, trigger });
        if (typeof res.data.count === "number") {
          setSnapshotCount(res.data.count);
        }
      } catch {
        // Non-blocking snapshot error
      }
    },
    [id]
  );

  const initWebcam = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError("Camera API unavailable in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      setWebcamActive(true);
      setWebcamError("");
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setWebcamError("Camera permission denied. Continuing with browser proctoring.");
    }
  };

  const performSubmit = useCallback(
    async (
      reason: "manual" | "timer_expired" | "max_violations" | "proctor_forced"
    ) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      stopWebcam();
      try {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        socketRef.current?.emit("exam:leave", { attemptId });
        const qIds = new Set([
          ...Object.keys(answersRef.current),
          ...Object.keys(textAnswersRef.current),
        ]);
        const payload = {
          submitReason: reason,
          answers: Array.from(qIds).map((questionId) => ({
            questionId,
            selectedAnswer: answersRef.current[questionId] ?? -1,
            textAnswer: textAnswersRef.current[questionId] ?? "",
          })),
        };
        const res = await api.post(`/exams/${id}/submit`, payload);
        navigate(`/results/${res.data.attempt._id}`, {
          replace: true,
          state: { fresh: true, reason },
        });
      } catch (err: any) {
        const fallbackAttemptId = err.response?.data?.attemptId;
        if (fallbackAttemptId) {
          navigate(`/results/${fallbackAttemptId}`, { replace: true });
          return;
        }
        submittedRef.current = false;
        setSubmitting(false);
        setError(err.response?.data?.message || "Submission failed");
      }
    },
    [id, attemptId, navigate]
  );

  const logViolation = useCallback(
    async (
      type:
        | "tab_switch"
        | "window_blur"
        | "fullscreen_exit"
        | "copy_attempt"
        | "context_menu"
        | "shortcut_blocked",
      message: string
    ) => {
      if (!exam || submittedRef.current) return;
      setWarningToast(message);
      setTimeout(() => setWarningToast(""), 4500);
      if (exam.requireWebcam) {
        captureSnapshot("violation");
      }
      try {
        const res = await api.post(`/exams/${id}/violations`, { type, message });
        setViolationCount(res.data.violationCount);
        setTrustScore(res.data.trustScore);
        if (res.data.shouldAutoSubmit) {
          performSubmit("max_violations");
        }
      } catch {
        // Ignore network hiccup
      }
    },
    [exam, id, captureSnapshot, performSubmit]
  );

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } catch {
      // Continue gracefully
    }
  };

  const startExam = async () => {
    setError("");
    try {
      if (preview?.requireFullscreen) {
        await enterFullscreen();
      }
      if (preview?.requireWebcam) {
        await initWebcam();
      }
      const res = await api.post(`/exams/${id}/start`);
      const activeExam: ActiveExam = res.data.exam;
      const att = res.data.attempt;
      setExam(activeExam);
      setAttemptId(att.id);
      setExpiresAt(new Date(att.expiresAt).getTime());
      setRemaining(att.remainingSeconds);
      setViolationCount(att.violationCount || 0);
      setTrustScore(att.trustScore ?? 100);
      if (att.draftAnswers && typeof att.draftAnswers === "object") {
        setAnswers(att.draftAnswers);
        answersRef.current = att.draftAnswers;
      }
      if (att.draftTextAnswers && typeof att.draftTextAnswers === "object") {
        setTextAnswers(att.draftTextAnswers);
        textAnswersRef.current = att.draftTextAnswers;
      }
    } catch (err: any) {
      if (err.response?.data?.attemptId) {
        navigate(`/results/${err.response.data.attemptId}`, { replace: true });
        return;
      }
      setError(err.response?.data?.message || "Unable to start examination");
    }
  };

  // Connect webcam video element & take periodic snapshots
  useEffect(() => {
    if (!exam || !webcamActive) return;
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
    const startSnap = window.setTimeout(() => captureSnapshot("exam_start"), 2500);
    const interval = window.setInterval(() => captureSnapshot("periodic"), 45000);
    return () => {
      clearTimeout(startSnap);
      clearInterval(interval);
    };
  }, [exam, webcamActive, captureSnapshot]);

  // Connect Socket.IO for Live Proctoring
  useEffect(() => {
    if (!exam || !attemptId) return;
    const socket = createExamSocket();
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("exam:join", {
        attemptId,
        examId: exam._id,
        examTitle: exam.title,
        totalQuestions: exam.questions.length,
        answeredCount: Object.keys(answersRef.current).length,
        violationCount,
        trustScore,
      });
    });

    socket.on("student:warning", (data: { message: string }) => {
      setProctorAlert(data.message);
      setTimeout(() => setProctorAlert(""), 7000);
    });

    socket.on("student:force-submit", () => {
      performSubmit("proctor_forced");
    });

    return () => {
      socket.emit("exam:leave", { attemptId });
      socket.disconnect();
    };
  }, [exam, attemptId, performSubmit]);

  // Emit live progress when answer or question changes
  useEffect(() => {
    if (!exam || !attemptId || !socketRef.current) return;
    socketRef.current.emit("exam:progress", {
      attemptId,
      answeredCount: Object.keys(answers).length,
      currentQuestion: currentIdx + 1,
    });
  }, [exam, attemptId, answers, currentIdx]);

  // Auto-save draft answers to server
  const scheduleAutoSave = useCallback(
    (nextAnswers: Record<string, number>, nextTextAnswers?: Record<string, string>) => {
      setSaveState("saving");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          await api.patch(`/exams/${id}/save-progress`, {
            answers: nextAnswers,
            textAnswers: nextTextAnswers ?? textAnswersRef.current,
          });
          setSaveState("saved");
        } catch {
          setSaveState("idle");
        }
      }, 700);
    },
    [id]
  );

  // Server-synced countdown with AUTO-SUBMIT
  useEffect(() => {
    if (!exam || !expiresAt) return;
    const tick = () => {
      const left = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0 && !submittedRef.current) {
        performSubmit("timer_expired");
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [exam, expiresAt, performSubmit]);

  // Browser proctoring event listeners
  useEffect(() => {
    if (!exam) return;

    const onVisibility = () => {
      if (document.hidden) {
        lastBlurRef.current = Date.now();
        logViolation("tab_switch", "Tab switch detected! Stay on the exam tab.");
      }
    };

    const onBlur = () => {
      const now = Date.now();
      if (now - lastBlurRef.current < 1200) return;
      lastBlurRef.current = now;
      if (!document.hidden) {
        logViolation("window_blur", "Window focus lost! Do not switch applications.");
      }
    };

    const onFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active && exam.requireFullscreen) {
        logViolation("fullscreen_exit", "Fullscreen exited! Return to fullscreen immediately.");
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      logViolation("copy_attempt", "Copy/cut/paste is disabled during this examination.");
    };

    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      logViolation("context_menu", "Right-click menu is disabled during this examination.");
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const blocked =
        e.key === "F12" ||
        (ctrlOrMeta && e.shiftKey && ["i", "j", "c"].includes(key)) ||
        (ctrlOrMeta && ["c", "v", "x", "u", "s", "p"].includes(key));
      if (blocked) {
        e.preventDefault();
        logViolation("shortcut_blocked", "Blocked keyboard shortcut detected.");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onCopy);
    document.addEventListener("contextmenu", onContext);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onCopy);
      document.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exam, logViolation]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-soft">
        <AlertTriangle className="mx-auto mb-3 text-rose-500" size={36} />
        <h2 className="text-xl font-extrabold">Unable to open exam</h2>
        <p className="mt-2 text-sm text-rose-600">{error}</p>
        <button
          onClick={() => navigate("/exams")}
          className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white"
        >
          Back to examinations
        </button>
      </div>
    );
  }

  if (!preview) {
    return <p className="text-sm font-semibold text-slate-500">Loading examination details…</p>;
  }

  if (!exam) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-soft">
        <small className="font-bold uppercase tracking-widest text-indigo-600">
          {preview.subject}
        </small>
        <h1 className="mt-2 text-3xl font-extrabold">{preview.title}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {preview.description || "Read the assessment rules carefully before starting."}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <b className="block text-lg">{preview.durationMinutes}m</b>
            <small className="text-slate-500">Duration</small>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <b className="block text-lg">{preview.questions?.length || 0}</b>
            <small className="text-slate-500">Questions</small>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <b className="block text-lg">{preview.totalMarks}</b>
            <small className="text-slate-500">Total marks</small>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <b className="block text-lg">
              {preview.negativeMarking > 0 ? `-${preview.negativeMarking}` : "None"}
            </b>
            <small className="text-slate-500">Negative</small>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-amber-800">
            <ShieldAlert size={18} /> Proctoring &amp; Integrity Rules
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-5 text-amber-900">
            <li>
              Your answers are <b>auto-saved</b> to the server as you select options.
            </li>
            <li>
              The timer is server-controlled and <b>auto-submits</b> at 00:00.
            </li>
            {preview.requireFullscreen && (
              <li>Fullscreen mode is required during the examination.</li>
            )}
            {preview.requireWebcam && (
              <li>
                <b>Webcam snapshot proctoring</b> is enabled for this exam.
              </li>
            )}
            <li>
              Live proctors can monitor activity and send warnings. Reaching{" "}
              <b>{preview.maxViolations} warnings</b> triggers auto-submission.
            </li>
          </ul>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            onClick={startExam}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
          >
            <ShieldCheck size={18} />
            {preview.requireFullscreen ? "Enter fullscreen & start exam" : "Start exam now"}
          </button>
          <button
            onClick={() => navigate("/exams")}
            className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const question = exam.questions[currentIdx];
  const answeredCount = new Set([
    ...Object.keys(answers),
    ...Object.entries(textAnswers)
      .filter(([, v]) => v.trim().length > 0)
      .map(([k]) => k),
  ]).size;
  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const lowTime = remaining <= 60;

  return (
    <div className="select-none" data-attempt-id={attemptId}>
      {warningToast && (
        <div className="fixed right-5 top-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-rose-300 bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-2xl">
          <AlertTriangle size={20} className="shrink-0" />
          <span>{warningToast}</span>
        </div>
      )}

      {proctorAlert && (
        <div className="fixed left-1/2 top-5 z-50 flex max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-300 bg-amber-500 px-5 py-3 text-sm font-extrabold text-white shadow-2xl">
          <ShieldAlert size={20} className="shrink-0" />
          <span>PROCTOR MESSAGE: {proctorAlert}</span>
        </div>
      )}

      {exam.requireFullscreen && !isFullscreen && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/80 p-5 backdrop-blur-sm">
          <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
            <Maximize2 className="mx-auto mb-3 text-amber-500" size={36} />
            <h2 className="text-xl font-extrabold">Fullscreen Required</h2>
            <p className="mt-2 text-sm text-slate-500">
              Exiting fullscreen has been logged as a violation ({violationCount}/
              {exam.maxViolations}). Return to fullscreen to continue.
            </p>
            <button
              onClick={enterFullscreen}
              className="mt-5 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white"
            >
              Return to fullscreen
            </button>
          </div>
        </div>
      )}

      {/* Top Sticky Exam Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#111d42] p-5 text-white shadow-soft">
        <div>
          <small className="font-bold uppercase tracking-widest text-indigo-300">
            {exam.subject}
          </small>
          <h1 className="mt-1 text-xl font-extrabold">{exam.title}</h1>
          <div className="mt-1 flex items-center gap-3 text-[11px] font-semibold text-indigo-200">
            <span className="inline-flex items-center gap-1">
              <Save size={12} />{" "}
              {saveState === "saving"
                ? "Auto-saving…"
                : saveState === "saved"
                ? "Draft saved"
                : "Auto-save ready"}
            </span>
            {exam.requireWebcam && (
              <span className="inline-flex items-center gap-1">
                {webcamActive ? (
                  <>
                    <Camera size={12} className="text-emerald-300" /> Cam ON ({snapshotCount})
                  </>
                ) : (
                  <>
                    <CameraOff size={12} className="text-amber-300" /> Cam OFF
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`rounded-xl px-4 py-2 text-center ${
              violationCount > 0
                ? "bg-amber-500/20 text-amber-200"
                : "bg-emerald-500/20 text-emerald-200"
            }`}
          >
            <small className="block text-[10px] font-bold uppercase">Trust Score</small>
            <b className="text-lg">{trustScore}%</b>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-2 text-center">
            <small className="block text-[10px] font-bold uppercase text-indigo-200">
              Warnings
            </small>
            <b className="text-lg">
              {violationCount}/{exam.maxViolations}
            </b>
          </div>
          <div
            className={`rounded-xl px-4 py-2 text-center ${
              lowTime ? "bg-rose-600 text-white animate-pulse" : "bg-indigo-500 text-white"
            }`}
          >
            <small className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase">
              <Clock3 size={11} /> Remaining
            </small>
            <b className="text-2xl tabular-nums">
              {mins}:{secs}
            </b>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        {/* Question Card */}
        <div className="rounded-2xl bg-white p-6 shadow-soft">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
            <span>
              QUESTION {currentIdx + 1} OF {exam.questions.length}
            </span>
            <div className="flex items-center gap-3">
              <span>{question.marks} MARK(S)</span>
              <button
                type="button"
                onClick={() =>
                  setFlagged((f) => ({ ...f, [question._id]: !f[question._id] }))
                }
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  flagged[question._id]
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                <Flag size={13} /> {flagged[question._id] ? "Flagged" : "Flag review"}
              </button>
            </div>
          </div>

          <h2 className="text-lg font-bold leading-relaxed text-slate-900">{question.prompt}</h2>

          <div className="mt-5 grid gap-2.5">
            {question.type === "descriptive" ? (
              <textarea
                rows={6}
                className="field select-text text-sm"
                placeholder="Type your detailed answer here (auto-saved automatically)…"
                value={textAnswers[question._id] || ""}
                onChange={(e) => {
                  const nextText = { ...textAnswers, [question._id]: e.target.value };
                  setTextAnswers(nextText);
                  scheduleAutoSave(answers, nextText);
                }}
              />
            ) : (
              question.options.map((opt, displayIdx) => {
                const selected = answers[question._id] === opt.originalIndex;
                return (
                  <button
                    key={`${question._id}-${opt.originalIndex}`}
                    onClick={() => {
                      const next = { ...answers, [question._id]: opt.originalIndex };
                      setAnswers(next);
                      scheduleAutoSave(next);
                    }}
                    className={`rounded-xl border p-4 text-left text-sm font-semibold transition ${
                      selected
                        ? "border-indigo-500 bg-indigo-50 text-indigo-800 shadow-sm"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <b className="mr-3 inline-grid h-6 w-6 place-items-center rounded-md bg-white text-xs text-slate-600 shadow-sm">
                      {String.fromCharCode(65 + displayIdx)}
                    </b>
                    {opt.text}
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 disabled:opacity-40"
            >
              <ChevronLeft size={16} /> Previous
            </button>

            {answers[question._id] !== undefined && (
              <button
                onClick={() => {
                  const copy = { ...answers };
                  delete copy[question._id];
                  setAnswers(copy);
                  scheduleAutoSave(copy);
                }}
                className="text-xs font-bold text-slate-400 hover:text-rose-500"
              >
                Clear selection
              </button>
            )}

            {currentIdx < exam.questions.length - 1 ? (
              <button
                onClick={() =>
                  setCurrentIdx((i) => Math.min(exam.questions.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
              >
                Next <ChevronRight size={16} />
              </button>
            ) : (
              <button
                onClick={() => setShowConfirm(true)}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Finish &amp; submit
              </button>
            )}
          </div>
        </div>

        {/* Question Navigator + Webcam Preview Sidebar */}
        <aside className="space-y-4">
          {exam.requireWebcam && (
            <div className="overflow-hidden rounded-2xl bg-[#111d42] text-white shadow-soft">
              <div className="flex items-center justify-between px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      webcamActive ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  Proctor Cam
                </span>
                <span>{snapshotCount}/12 snaps</span>
              </div>
              {webcamActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-36 w-full object-cover"
                />
              ) : (
                <div className="grid h-28 place-items-center p-3 text-center text-xs text-slate-300">
                  {webcamError || "Waiting for camera…"}
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-white p-5 shadow-soft">
            <h3 className="text-sm font-extrabold">Question Palette</h3>
            <p className="mt-1 text-xs text-slate-400">
              {answeredCount}/{exam.questions.length} answered
            </p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {exam.questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isAnswered = answers[q._id] !== undefined;
                const isFlagged = Boolean(flagged[q._id]);
                return (
                  <button
                    key={q._id}
                    onClick={() => setCurrentIdx(idx)}
                    className={`relative grid h-10 place-items-center rounded-lg text-xs font-extrabold transition ${
                      isCurrent
                        ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                        : isFlagged
                        ? "bg-amber-100 text-amber-800"
                        : isAnswered
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-1.5 border-t pt-3 text-[11px] font-semibold text-slate-500">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-200" /> Answered
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-amber-200" /> Flagged for review
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-slate-200" /> Unanswered
              </div>
            </div>

            <button
              disabled={submitting}
              onClick={() => setShowConfirm(true)}
              className="mt-5 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? "Submitting…" : "Submit examination"}
            </button>
          </div>
        </aside>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-xl font-extrabold">Submit examination?</h3>
            <p className="mt-2 text-sm text-slate-500">
              You have answered <b>{answeredCount}</b> out of <b>{exam.questions.length}</b>{" "}
              questions. Once submitted, you cannot change your answers.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600"
              >
                Keep reviewing
              </button>
              <button
                disabled={submitting}
                onClick={() => performSubmit("manual")}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                Confirm submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
