import { Router } from "express";
import mongoose from "mongoose";
import { Attempt, Exam } from "../models.js";
import { admin, asyncRoute, auth } from "../middleware/auth.js";
import {
  examSchema,
  importQuestionsSchema,
  saveProgressSchema,
  snapshotSchema,
  submitAttemptSchema,
  violationSchema,
} from "../validation/schemas.js";
import { emitViolationAlert, removeLiveSession } from "../realtime/socket.js";

const router = Router();

const VIOLATION_PENALTIES: Record<string, number> = {
  tab_switch: 20,
  window_blur: 10,
  fullscreen_exit: 20,
  copy_attempt: 10,
  context_menu: 5,
  shortcut_blocked: 10,
};

function calcTrustScore(violations: { type: string }[]) {
  const penalty = violations.reduce((sum, v) => sum + (VIOLATION_PENALTIES[v.type] ?? 10), 0);
  return Math.max(0, 100 - penalty);
}

function deterministicShuffle<T>(items: T[], seed: string): T[] {
  const arr = [...items];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const next = () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isValidId(id: string) {
  return mongoose.Types.ObjectId.isValid(id);
}

function computeTotalMarks(questions: { marks?: number }[]) {
  return questions.reduce((sum, q) => sum + Number(q.marks || 1), 0);
}

function parseOptionalDate(val?: string | null) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

// List exams
router.get(
  "/",
  auth,
  asyncRoute(async (req, res) => {
    const user = req.user!;
    const isAdmin = user.role === "admin";
    const filter = isAdmin ? {} : { status: "published" };
    const exams = await Exam.find(filter)
      .select(isAdmin ? {} : "-questions.correctAnswer -questions.explanation")
      .sort({ createdAt: -1 })
      .lean();

    if (isAdmin) {
      const counts = await Attempt.aggregate([
        { $match: { status: { $in: ["submitted", "auto_submitted"] } } },
        { $group: { _id: "$exam", count: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c: any) => [String(c._id), c.count]));
      res.json({
        exams: exams.map((e) => ({
          ...e,
          questionCount: e.questions?.length || 0,
          attemptCount: countMap.get(String(e._id)) || 0,
        })),
      });
      return;
    }

    const myAttempts = await Attempt.find({ student: user._id })
      .select("exam status score totalMarks percentage passed violationCount trustScore")
      .lean();
    const attemptMap = new Map(myAttempts.map((a) => [String(a.exam), a]));

    res.json({
      exams: exams.map((e) => {
        const att = attemptMap.get(String(e._id));
        const now = Date.now();
        const notStarted = Boolean(e.startsAt && new Date(e.startsAt).getTime() > now);
        const ended = Boolean(e.endsAt && new Date(e.endsAt).getTime() < now);
        return {
          ...e,
          questionCount: e.questions?.length || 0,
          questions: undefined,
          notStarted,
          ended,
          myAttempt: att
            ? {
                id: att._id,
                status: att.status,
                score: att.score,
                totalMarks: att.totalMarks,
                percentage: att.percentage,
                passed: att.passed,
                violationCount: att.violationCount,
                trustScore: att.trustScore,
              }
            : null,
        };
      }),
    });
  })
);

// Create exam (Admin)
router.post(
  "/",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const parsed = examSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid exam details" });
      return;
    }
    const data = parsed.data;
    const exam = await Exam.create({
      ...data,
      startsAt: parseOptionalDate(data.startsAt),
      endsAt: parseOptionalDate(data.endsAt),
      totalMarks: computeTotalMarks(data.questions),
      createdBy: req.user!._id,
    });
    res.status(201).json({ exam });
  })
);

// Get single exam
router.get(
  "/:id",
  auth,
  asyncRoute(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(400).json({ message: "Invalid exam ID" });
      return;
    }
    const exam = await Exam.findById(req.params.id).lean();
    if (!exam || (req.user!.role !== "admin" && exam.status !== "published")) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }
    if (req.user!.role !== "admin") {
      const safeQuestions = exam.questions.map((q) => ({
        _id: q._id,
        prompt: q.prompt,
        options: q.options,
        marks: q.marks,
      }));
      res.json({ exam: { ...exam, questions: safeQuestions } });
      return;
    }
    res.json({ exam });
  })
);

// Update exam (Admin)
router.put(
  "/:id",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(400).json({ message: "Invalid exam ID" });
      return;
    }
    const parsed = examSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid exam details" });
      return;
    }
    const data = parsed.data;
    const exam = await Exam.findByIdAndUpdate(
      req.params.id,
      {
        ...data,
        startsAt: parseOptionalDate(data.startsAt),
        endsAt: parseOptionalDate(data.endsAt),
        totalMarks: computeTotalMarks(data.questions),
      },
      { new: true, runValidators: true }
    );
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }
    res.json({ exam });
  })
);

// Delete exam (Admin)
router.delete(
  "/:id",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(400).json({ message: "Invalid exam ID" });
      return;
    }
    const deleted = await Exam.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }
    await Attempt.deleteMany({ exam: deleted._id });
    res.json({ message: "Exam and associated attempts deleted" });
  })
);

// Toggle publish status (Admin)
router.patch(
  "/:id/publish",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(400).json({ message: "Invalid exam ID" });
      return;
    }
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }
    if (!exam.questions.length) {
      res.status(400).json({ message: "Add at least one question before publishing" });
      return;
    }
    exam.status = exam.status === "published" ? "draft" : "published";
    await exam.save();
    res.json({ exam });
  })
);

// Bulk import questions JSON (Admin)
router.post(
  "/:id/import-questions",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    if (!isValidId(req.params.id)) {
      res.status(400).json({ message: "Invalid exam ID" });
      return;
    }
    const parsed = importQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid question format" });
      return;
    }
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }
    exam.questions.push(...(parsed.data.questions as any[]));
    exam.totalMarks = computeTotalMarks(exam.questions);
    await exam.save();
    res.json({ exam, added: parsed.data.questions.length });
  })
);

// Start or resume an exam attempt (Server-controlled timer!)
router.post(
  "/:id/start",
  auth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Student account required to take exams" });
      return;
    }
    if (!isValidId(req.params.id)) {
      res.status(400).json({ message: "Invalid exam ID" });
      return;
    }
    const exam = await Exam.findOne({ _id: req.params.id, status: "published" }).lean();
    if (!exam) {
      res.status(404).json({ message: "Exam not found or not published" });
      return;
    }

    const now = Date.now();
    if (exam.startsAt && new Date(exam.startsAt).getTime() > now) {
      res.status(403).json({ message: "This exam has not started yet" });
      return;
    }

    let attempt = await Attempt.findOne({ exam: exam._id, student: req.user!._id });
    if (attempt && attempt.status !== "in_progress") {
      res.status(409).json({
        message: "You have already completed this exam",
        attemptId: attempt._id,
      });
      return;
    }

    if (!attempt) {
      if (exam.endsAt && new Date(exam.endsAt).getTime() < now) {
        res.status(403).json({ message: "This exam window has closed" });
        return;
      }
      const startedAt = new Date(now);
      const expiresAt = new Date(now + exam.durationMinutes * 60000);
      attempt = await Attempt.create({
        exam: exam._id,
        student: req.user!._id,
        status: "in_progress",
        startedAt,
        expiresAt,
        totalMarks: computeTotalMarks(exam.questions),
        violations: [],
        violationCount: 0,
        trustScore: 100,
      });
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
    );

    const seed = `${attempt._id}-${exam._id}`;
    let preparedQuestions = exam.questions.map((q) => {
      const qType = q.type || "mcq";
      const optionsWithIdx =
        qType === "mcq"
          ? q.options.map((text, idx) => ({ text, originalIndex: idx }))
          : [];
      const orderedOptions =
        qType === "mcq" && exam.shuffleOptions
          ? deterministicShuffle(optionsWithIdx, `${seed}-${q._id}`)
          : optionsWithIdx;
      return {
        _id: q._id,
        type: qType,
        prompt: q.prompt,
        marks: q.marks,
        options: orderedOptions,
      };
    });

    if (exam.shuffleQuestions) {
      preparedQuestions = deterministicShuffle(preparedQuestions, seed);
    }

    res.json({
      attempt: {
        id: attempt._id,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        remainingSeconds,
        violationCount: attempt.violationCount,
        trustScore: attempt.trustScore,
        violations: attempt.violations,
        draftAnswers: attempt.draftAnswers ? Object.fromEntries(attempt.draftAnswers) : {},
        draftTextAnswers: attempt.draftTextAnswers
          ? Object.fromEntries(attempt.draftTextAnswers)
          : {},
      },
      exam: {
        _id: exam._id,
        title: exam.title,
        description: exam.description,
        subject: exam.subject,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passPercentage: exam.passPercentage,
        negativeMarking: exam.negativeMarking,
        requireFullscreen: exam.requireFullscreen,
        requireWebcam: Boolean(exam.requireWebcam),
        maxViolations: exam.maxViolations,
        questions: preparedQuestions,
      },
    });
  })
);

// Auto-save draft answers
router.patch(
  "/:id/save-progress",
  auth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Student account required" });
      return;
    }
    const parsed = saveProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid progress payload" });
      return;
    }
    const attempt = await Attempt.findOne({
      exam: req.params.id,
      student: req.user!._id,
      status: "in_progress",
    });
    if (!attempt) {
      res.status(404).json({ message: "Active attempt not found" });
      return;
    }
    const nextMap = new Map<string, number>();
    for (const [qId, val] of Object.entries(parsed.data.answers || {})) {
      if (val >= 0) nextMap.set(qId, val);
    }
    const nextTextMap = new Map<string, string>();
    for (const [qId, txt] of Object.entries(parsed.data.textAnswers || {})) {
      if (txt.trim()) nextTextMap.set(qId, txt);
    }
    attempt.draftAnswers = nextMap;
    attempt.draftTextAnswers = nextTextMap;
    await attempt.save();
    res.json({ saved: true, answeredCount: nextMap.size + nextTextMap.size });
  })
);

// Upload webcam proctoring snapshot
router.post(
  "/:id/snapshots",
  auth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Student account required" });
      return;
    }
    const parsed = snapshotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid snapshot" });
      return;
    }
    const attempt = await Attempt.findOne({
      exam: req.params.id,
      student: req.user!._id,
      status: "in_progress",
    });
    if (!attempt) {
      res.status(404).json({ message: "Active attempt not found" });
      return;
    }
    if (attempt.snapshots.length >= 12) {
      res.json({ stored: false, count: attempt.snapshots.length, limitReached: true });
      return;
    }
    attempt.snapshots.push({
      imageData: parsed.data.imageData,
      trigger: parsed.data.trigger,
      capturedAt: new Date(),
    });
    await attempt.save();
    res.status(201).json({ stored: true, count: attempt.snapshots.length });
  })
);

// Log a proctoring violation
router.post(
  "/:id/violations",
  auth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Student account required" });
      return;
    }
    const parsed = violationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid violation event" });
      return;
    }
    const exam = await Exam.findById(req.params.id).select("maxViolations").lean();
    const attempt = await Attempt.findOne({
      exam: req.params.id,
      student: req.user!._id,
      status: "in_progress",
    });
    if (!exam || !attempt) {
      res.status(404).json({ message: "Active attempt not found" });
      return;
    }

    attempt.violations.push({
      type: parsed.data.type,
      message: parsed.data.message || parsed.data.type.replace("_", " "),
      occurredAt: new Date(),
    });
    attempt.violationCount = attempt.violations.length;
    attempt.trustScore = calcTrustScore(attempt.violations);
    await attempt.save();

    emitViolationAlert({
      attemptId: String(attempt._id),
      examId: String(exam._id),
      studentName: req.user!.name,
      type: parsed.data.type,
      message: parsed.data.message || parsed.data.type.replace("_", " "),
      violationCount: attempt.violationCount,
      trustScore: attempt.trustScore,
      occurredAt: new Date().toISOString(),
    });

    res.json({
      violationCount: attempt.violationCount,
      trustScore: attempt.trustScore,
      maxViolations: exam.maxViolations,
      shouldAutoSubmit: attempt.violationCount >= exam.maxViolations,
    });
  })
);

// Submit exam attempt (validates server-side timer & computes marks with negative marking)
router.post(
  "/:id/submit",
  auth,
  asyncRoute(async (req, res) => {
    if (req.user!.role !== "student") {
      res.status(403).json({ message: "Student account required" });
      return;
    }
    const parsed = submitAttemptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid submission" });
      return;
    }

    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }

    const attempt = await Attempt.findOne({ exam: exam._id, student: req.user!._id });
    if (!attempt) {
      res.status(400).json({ message: "Exam session not started" });
      return;
    }
    if (attempt.status !== "in_progress") {
      res.status(409).json({ message: "Attempt already submitted", attemptId: attempt._id });
      return;
    }

    const now = Date.now();
    const graceExpired = now > new Date(attempt.expiresAt).getTime() + 45000;
    const isAuto =
      parsed.data.submitReason !== "manual" || graceExpired;
    const finalReason = graceExpired
      ? "timer_expired"
      : parsed.data.submitReason;

    const submittedMap = new Map(
      parsed.data.answers.map((a) => [String(a.questionId), a])
    );

    let rawScore = 0;
    let hasPendingDescriptive = false;
    const negPenalty = Number(exam.negativeMarking || 0);
    const evaluatedAnswers = exam.questions.map((q) => {
      const entry = submittedMap.get(String(q._id));
      if (q.type === "descriptive") {
        const text = (entry?.textAnswer || "").trim();
        if (text) hasPendingDescriptive = true;
        return {
          questionId: q._id,
          selectedAnswer: -1,
          textAnswer: text,
          isCorrect: false,
          marksAwarded: 0,
          pendingReview: Boolean(text),
          feedback: "",
        };
      }
      const selected = entry && Number.isInteger(entry.selectedAnswer) ? entry.selectedAnswer : -1;
      const attempted = selected >= 0;
      const isCorrect = attempted && selected === q.correctAnswer;
      let marksAwarded = 0;
      if (isCorrect) {
        marksAwarded = q.marks;
      } else if (attempted && negPenalty > 0) {
        marksAwarded = -negPenalty;
      }
      rawScore += marksAwarded;
      return {
        questionId: q._id,
        selectedAnswer: selected,
        textAnswer: "",
        isCorrect,
        marksAwarded,
        pendingReview: false,
        feedback: "",
      };
    });

    const totalMarks = computeTotalMarks(exam.questions);
    const finalScore = Math.max(0, Math.round(rawScore * 100) / 100);
    const percentage = totalMarks ? Math.round((finalScore / totalMarks) * 100) : 0;
    const passed = !hasPendingDescriptive && percentage >= (exam.passPercentage ?? 40);

    attempt.answers = evaluatedAnswers;
    attempt.needsGrading = hasPendingDescriptive;
    attempt.score = finalScore;
    attempt.totalMarks = totalMarks;
    attempt.percentage = percentage;
    attempt.passed = passed;
    attempt.status = isAuto ? "auto_submitted" : "submitted";
    attempt.submitReason = finalReason;
    attempt.submittedAt = new Date(now);
    attempt.trustScore = calcTrustScore(attempt.violations);
    await attempt.save();

    removeLiveSession(String(attempt._id));

    res.status(200).json({ attempt });
  })
);

export default router;
