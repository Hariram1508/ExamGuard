import { Router } from "express";
import mongoose from "mongoose";
import { Attempt, Exam } from "../models.js";
import { admin, asyncRoute, auth } from "../middleware/auth.js";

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
        prompt: q.prompt,
        options: q.options,
        marks: q.marks,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation || "",
        selectedAnswer: a?.selectedAnswer ?? -1,
        isCorrect: a?.isCorrect ?? false,
        marksAwarded: a?.marksAwarded ?? 0,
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
