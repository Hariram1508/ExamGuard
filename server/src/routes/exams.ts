import { Router } from "express";
import { Exam } from "../models/Exam.js";
import { Attempt } from "../models/Attempt.js";
import { asyncRoute, requireAdmin, requireAuth } from "../middleware/auth.js";
import { validateExamPayload } from "../utils/validation.js";

const router = Router();

router.get(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const isAdmin = req.user!.role === "admin";
    const filter = isAdmin ? {} : { status: "published" };

    const exams = await Exam.find(filter)
      .select(isAdmin ? {} : "-questions.correctAnswer -questions.explanation")
      .sort({ createdAt: -1 })
      .lean();

    if (isAdmin) {
      const counts = await Attempt.aggregate([
        { $match: { status: "submitted" } },
        { $group: { _id: "$exam", count: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
      return res.json({
        exams: exams.map((e) => ({ ...e, attemptCount: countMap.get(String(e._id)) || 0 })),
      });
    }

    const myAttempts = await Attempt.find({ student: req.user!.id })
      .select("exam status score totalMarks percentage passed warningCount")
      .lean();
    const attemptMap = new Map(myAttempts.map((a) => [String(a.exam), a]));

    res.json({
      exams: exams.map((e) => ({
        ...e,
        myAttempt: attemptMap.get(String(e._id)) || null,
      })),
    });
  })
);

router.post(
  "/",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const { error, data } = validateExamPayload(req.body || {});
    if (error || !data) {
      return res.status(400).json({ message: error || "Invalid exam details" });
    }

    const exam = await Exam.create({
      ...data,
      createdBy: req.user!.id,
    });
    res.status(201).json({ exam });
  })
);

router.get(
  "/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const exam = await Exam.findById(req.params.id);
    if (!exam || (req.user!.role !== "admin" && exam.status !== "published")) {
      return res.status(404).json({ message: "Exam not found" });
    }

    const obj = exam.toObject();
    if (req.user!.role !== "admin") {
      const safeQuestions = obj.questions.map((q) => ({
        _id: q._id,
        prompt: q.prompt,
        options: q.options,
        marks: q.marks,
      }));
      return res.json({ exam: { ...obj, questions: safeQuestions } });
    }
    res.json({ exam: obj });
  })
);

router.put(
  "/:id",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    const { error, data } = validateExamPayload(req.body || {});
    if (error || !data) {
      return res.status(400).json({ message: error || "Invalid exam details" });
    }

    Object.assign(exam, data);
    await exam.save();
    res.json({ exam });
  })
);

router.delete(
  "/:id",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const exam = await Exam.findByIdAndDelete(req.params.id);
    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }
    await Attempt.deleteMany({ exam: exam._id });
    res.json({ message: "Exam deleted" });
  })
);

router.patch(
  "/:id/publish",
  requireAuth,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }
    if (!exam.questions.length) {
      return res.status(400).json({ message: "Add questions before publishing" });
    }
    exam.status = exam.status === "published" ? "draft" : "published";
    await exam.save();
    res.json({ exam });
  })
);

export default router;
