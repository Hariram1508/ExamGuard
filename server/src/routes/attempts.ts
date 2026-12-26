import { Router } from "express";
import { Exam, IExam } from "../models/Exam.js";
import { Attempt, IAttempt, ViolationType } from "../models/Attempt.js";
import { asyncRoute, requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();

const VALID_VIOLATIONS = new Set<ViolationType>([
  "tab_switch",
  "window_blur",
  "fullscreen_exit",
  "copy_paste",
  "devtools",
]);

function gradeAttempt(
  exam: IExam,
  submittedAnswers: Array<{ questionId: string; selectedAnswer: number }>
) {
  let rawScore = 0;
  const negativePenalty = exam.negativeMarking || 0;

  const answers = exam.questions.map((q) => {
    const found = submittedAnswers.find((x) => String(x.questionId) === String(q._id));
    const selected =
      found && Number.isInteger(found.selectedAnswer) ? found.selectedAnswer : -1;
    const isCorrect = selected === q.correctAnswer;
    let marksAwarded = 0;
    if (isCorrect) {
      marksAwarded = q.marks;
    } else if (selected >= 0 && negativePenalty > 0) {
      marksAwarded = -negativePenalty;
    }
    rawScore += marksAwarded;
    return {
      questionId: q._id,
      selectedAnswer: selected,
      isCorrect,
      marksAwarded,
    };
  });

  const totalMarks = exam.questions.reduce((sum, q) => sum + q.marks, 0);
  const clampedScore = Math.max(0, Math.round(rawScore * 100) / 100);
  const percentage = totalMarks ? Math.round((clampedScore / totalMarks) * 100) : 0;
  const passed = percentage >= (exam.passingPercentage ?? 50);

  return { answers, score: clampedScore, totalMarks, percentage, passed };
}

async function finalizeAttempt(
  attempt: IAttempt,
  exam: IExam,
  rawAnswers: Array<{ questionId: string; selectedAnswer: number }>,
  autoSubmitted: boolean,
  autoSubmitReason = ""
) {
  const graded = gradeAttempt(exam, rawAnswers);
  attempt.answers = graded.answers;
  attempt.score = graded.score;
  attempt.totalMarks = graded.totalMarks;
  attempt.percentage = graded.percentage;
  attempt.passed = graded.passed;
  attempt.status = "submitted";
  attempt.submittedAt = new Date();
  attempt.autoSubmitted = autoSubmitted;
  attempt.autoSubmitReason = autoSubmitReason;
  await attempt.save();
  return attempt;
}

/** Start or resume an exam attempt, recording authoritative startedAt on the server. */
router.post(
  "/exams/:id/start",
  requireAuth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      return res.status(403).json({ message: "Student account required" });
    }

    const exam = await Exam.findOne({ _id: req.params.id, status: "published" });
    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    const now = Date.now();
    if (exam.scheduledStart && now < exam.scheduledStart.getTime()) {
      return res.status(403).json({
        message: `This exam opens on ${exam.scheduledStart.toLocaleString()}`,
      });
    }

    let attempt = await Attempt.findOne({ exam: exam._id, student: req.user!.id });
    if (attempt?.status === "submitted") {
      return res.status(409).json({
        message: "Attempt already submitted",
        attemptId: attempt._id,
      });
    }

    if (!attempt) {
      if (exam.scheduledEnd && now > exam.scheduledEnd.getTime()) {
        return res.status(403).json({ message: "This exam window has closed" });
      }
      attempt = await Attempt.create({
        exam: exam._id,
        student: req.user!.id,
        status: "in_progress",
        startedAt: new Date(),
        totalMarks: exam.totalMarks,
      });
    }

    const deadlineMs = attempt.startedAt.getTime() + exam.durationMinutes * 60_000;
    const remainingSeconds = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));

    // If time already elapsed while away, auto-finalize using saved draft answers.
    if (remainingSeconds === 0) {
      const draftList = attempt.draftAnswers.map((d) => ({
        questionId: String(d.questionId),
        selectedAnswer: d.selectedAnswer,
      }));
      await finalizeAttempt(attempt, exam, draftList, true, "Time expired");
      return res.status(409).json({
        message: "Your exam time expired and your saved answers were submitted.",
        attemptId: attempt._id,
        autoFinalized: true,
      });
    }

    res.json({
      attempt: {
        _id: attempt._id,
        startedAt: attempt.startedAt,
        warningCount: attempt.warningCount,
        trustScore: attempt.trustScore,
        draftAnswers: attempt.draftAnswers,
      },
      remainingSeconds,
    });
  })
);

/** Save draft answers mid-exam so page reloads don't lose progress. */
router.patch(
  "/exams/:id/progress",
  requireAuth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      return res.status(403).json({ message: "Student account required" });
    }
    const attempt = await Attempt.findOne({
      exam: req.params.id,
      student: req.user!.id,
      status: "in_progress",
    });
    if (!attempt) {
      return res.status(404).json({ message: "Active attempt not found" });
    }

    const raw = Array.isArray(req.body.answers) ? req.body.answers : [];
    attempt.draftAnswers = raw
      .filter((a: any) => a?.questionId && Number.isInteger(a?.selectedAnswer))
      .map((a: any) => ({
        questionId: a.questionId,
        selectedAnswer: a.selectedAnswer,
      }));
    await attempt.save();
    res.json({ ok: true });
  })
);

/** Log a proctoring violation during an active attempt. */
router.post(
  "/exams/:id/violations",
  requireAuth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      return res.status(403).json({ message: "Student account required" });
    }

    const type = req.body.type as ViolationType;
    if (!VALID_VIOLATIONS.has(type)) {
      return res.status(400).json({ message: "Invalid violation type" });
    }

    const [exam, attempt] = await Promise.all([
      Exam.findById(req.params.id),
      Attempt.findOne({
        exam: req.params.id,
        student: req.user!.id,
        status: "in_progress",
      }),
    ]);

    if (!exam || !attempt) {
      return res.status(404).json({ message: "Active attempt not found" });
    }

    attempt.violations.push({
      type,
      timestamp: new Date(),
      details: typeof req.body.details === "string" ? req.body.details.slice(0, 200) : "",
    });
    attempt.warningCount = attempt.violations.length;
    const maxWarnings = exam.proctoring?.maxWarnings || 3;
    attempt.trustScore = Math.max(0, Math.round(100 - (attempt.warningCount / maxWarnings) * 70));
    await attempt.save();

    res.json({
      warningCount: attempt.warningCount,
      trustScore: attempt.trustScore,
      maxWarnings,
      shouldAutoSubmit: Boolean(exam.proctoring?.enabled && attempt.warningCount >= maxWarnings),
    });
  })
);

/** Submit an exam attempt (supports both /submit and legacy /attempts). */
const submitHandler = asyncRoute(async (req, res) => {
  if (req.user!.role !== "student") {
    return res.status(403).json({ message: "Student account required" });
  }

  const exam = await Exam.findOne({ _id: req.params.id, status: "published" });
  if (!exam) {
    return res.status(404).json({ message: "Exam not found" });
  }

  let attempt = await Attempt.findOne({ exam: exam._id, student: req.user!.id });
  if (attempt?.status === "submitted") {
    return res.status(409).json({ message: "Attempt already submitted", attemptId: attempt._id });
  }

  if (!attempt) {
    attempt = new Attempt({
      exam: exam._id,
      student: req.user!.id,
      status: "in_progress",
      startedAt: new Date(),
    });
  }

  const graceMs = 45_000;
  const expired = Date.now() > attempt.startedAt.getTime() + exam.durationMinutes * 60_000 + graceMs;
  const submitted = Array.isArray(req.body.answers) ? req.body.answers : [];
  const autoSubmitted = Boolean(req.body.autoSubmitted) || expired;
  const reason =
    typeof req.body.autoSubmitReason === "string" && req.body.autoSubmitReason
      ? req.body.autoSubmitReason
      : expired
        ? "Time expired"
        : "";

  await finalizeAttempt(attempt, exam, submitted, autoSubmitted, reason);
  res.status(201).json({ attempt });
});

router.post("/exams/:id/submit", requireAuth, submitHandler);
router.post("/exams/:id/attempts", requireAuth, submitHandler);

/** Student's own submitted attempts. */
router.get(
  "/attempts/mine",
  requireAuth,
  asyncRoute(async (req, res) => {
    const attempts = await Attempt.find({ student: req.user!.id, status: "submitted" })
      .populate("exam", "title subject passingPercentage durationMinutes")
      .sort({ submittedAt: -1 });
    res.json({ attempts });
  })
);

/** Admin: list all submitted attempts, optionally filtered by exam or flagged violations. */
router.get(
  "/attempts",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const filter: Record<string, unknown> = { status: "submitted" };
    if (typeof req.query.examId === "string" && req.query.examId) {
      filter.exam = req.query.examId;
    }
    if (req.query.flagged === "true") {
      filter.warningCount = { $gt: 0 };
    }

    const attempts = await Attempt.find(filter)
      .populate("exam", "title subject passingPercentage")
      .populate("student", "name email")
      .sort({ submittedAt: -1 })
      .limit(200);
    res.json({ attempts });
  })
);

/** Detailed attempt review (answers, explanations, and proctoring violation log). */
router.get(
  "/attempts/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id)
      .populate("student", "name email")
      .populate("exam");

    if (!attempt) {
      return res.status(404).json({ message: "Attempt not found" });
    }

    const studentId = (attempt.student as any)?._id?.toString() || String(attempt.student);
    if (req.user!.role !== "admin" && studentId !== req.user!.id) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (attempt.status !== "submitted") {
      return res.status(400).json({ message: "Attempt is still in progress" });
    }

    res.json({ attempt });
  })
);

export default router;
