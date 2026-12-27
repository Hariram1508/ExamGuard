import { Router } from "express";
import mongoose from "mongoose";
import { Attempt, Exam } from "../models.js";
import { admin, asyncRoute, auth } from "../middleware/auth.js";
import { gradeAttemptSchema } from "../validation/schemas.js";

const router = Router();

// Student's own attempts
router.get(
  "/mine",
  auth,
  asyncRoute(async (req, res) => {
    const attempts = await Attempt.find({
      student: req.user!._id,
      status: { $in: ["submitted", "auto_submitted"] },
    })
      .populate("exam", "title subject passPercentage totalMarks negativeMarking")
      .sort({ submittedAt: -1 })
      .lean();
    res.json({ attempts });
  })
);

// Admin: Pending manual grading queue (descriptive answers)
router.get(
  "/grading/pending",
  auth,
  admin,
  asyncRoute(async (_req, res) => {
    const attempts = await Attempt.find({
      needsGrading: true,
      status: { $in: ["submitted", "auto_submitted"] },
    })
      .populate("exam", "title subject passPercentage")
      .populate("student", "name email")
      .sort({ submittedAt: 1 })
      .lean();
    res.json({ attempts });
  })
);

// Admin: Grade descriptive answers and recalculate final score
router.patch(
  "/:id/grade",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ message: "Invalid attempt ID" });
      return;
    }
    const parsed = gradeAttemptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid grades" });
      return;
    }
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      res.status(404).json({ message: "Attempt not found" });
      return;
    }
    const exam = await Exam.findById(attempt.exam).lean();
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }

    const gradeMap = new Map(parsed.data.grades.map((g) => [g.questionId, g]));
    for (const ans of attempt.answers) {
      const g = gradeMap.get(String(ans.questionId));
      if (g) {
        const q = exam.questions.find((qq) => String(qq._id) === String(ans.questionId));
        const maxMarks = q?.marks ?? 100;
        ans.marksAwarded = Math.min(maxMarks, Math.max(0, g.marksAwarded));
        ans.feedback = g.feedback || "";
        ans.pendingReview = false;
        ans.isCorrect = ans.marksAwarded > 0;
      }
    }

    const rawScore = attempt.answers.reduce((sum, a) => sum + (a.marksAwarded || 0), 0);
    const totalMarks = attempt.totalMarks || exam.questions.reduce((s, q) => s + q.marks, 0);
    attempt.score = Math.max(0, Math.round(rawScore * 100) / 100);
    attempt.percentage = totalMarks ? Math.round((attempt.score / totalMarks) * 100) : 0;
    attempt.passed = attempt.percentage >= (exam.passPercentage ?? 40);
    attempt.needsGrading = attempt.answers.some((a) => a.pendingReview);
    attempt.markModified("answers");
    await attempt.save();

    res.json({ attempt });
  })
);

// Detailed attempt review (Student owns it, or Admin)
router.get(
  "/:id",
  auth,
  asyncRoute(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ message: "Invalid attempt ID" });
      return;
    }
    const attempt = await Attempt.findById(req.params.id)
      .populate("student", "name email")
      .lean();
    if (!attempt) {
      res.status(404).json({ message: "Attempt not found" });
      return;
    }

    const isOwner = String((attempt.student as any)._id || attempt.student) === String(req.user!._id);
    if (req.user!.role !== "admin" && !isOwner) {
      res.status(403).json({ message: "You do not have permission to view this result" });
      return;
    }
    if (req.user!.role !== "admin" && attempt.status === "in_progress") {
      res.status(400).json({ message: "Submit the exam before viewing the review" });
      return;
    }

    const exam = await Exam.findById(attempt.exam).lean();
    if (!exam) {
      res.status(404).json({ message: "Exam no longer exists" });
      return;
    }

    const ansMap = new Map(attempt.answers.map((a) => [String(a.questionId), a]));
    const review = exam.questions.map((q) => {
      const a = ansMap.get(String(q._id));
      return {
        questionId: q._id,
        type: q.type || "mcq",
        prompt: q.prompt,
        options: q.options,
        marks: q.marks,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation || "",
        selectedAnswer: a?.selectedAnswer ?? -1,
        textAnswer: a?.textAnswer || "",
        isCorrect: a?.isCorrect ?? false,
        marksAwarded: a?.marksAwarded ?? 0,
        pendingReview: Boolean(a?.pendingReview),
        feedback: a?.feedback || "",
      };
    });

    res.json({
      attempt: {
        ...attempt,
        examTitle: exam.title,
        subject: exam.subject,
        passPercentage: exam.passPercentage,
        negativeMarking: exam.negativeMarking,
        durationMinutes: exam.durationMinutes,
      },
      review,
    });
  })
);

// Admin: list all attempts with optional filters
router.get(
  "/",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const filter: Record<string, unknown> = {
      status: { $in: ["submitted", "auto_submitted"] },
    };
    if (req.query.examId && mongoose.Types.ObjectId.isValid(String(req.query.examId))) {
      filter.exam = req.query.examId;
    }
    if (req.query.flagged === "true") {
      filter.violationCount = { $gt: 0 };
    }
    const attempts = await Attempt.find(filter)
      .populate("exam", "title subject passPercentage")
      .populate("student", "name email")
      .sort({ submittedAt: -1 })
      .limit(300)
      .lean();
    res.json({ attempts });
  })
);

export default router;
