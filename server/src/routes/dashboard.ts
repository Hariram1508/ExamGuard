import { Router } from "express";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Exam } from "../models/Exam.js";
import { Attempt } from "../models/Attempt.js";
import { asyncRoute, requireAuth } from "../middleware/auth.js";

const router = Router();

function buildLast7DaysSkeleton() {
  const days: Array<{ key: string; label: string; count: number; avgScore: number }> = [];
  const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const now = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    days.push({ key, label: weekdayLabels[d.getDay()], count: 0, avgScore: 0 });
  }
  return days;
}

router.get(
  "/stats",
  requireAuth,
  asyncRoute(async (req, res) => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const isAdmin = req.user!.role === "admin";
    const baseMatch: Record<string, unknown> = { status: "submitted" };
    if (!isAdmin) {
      baseMatch.student = new mongoose.Types.ObjectId(req.user!.id);
    }

    const [dailyAgg, subjectAgg] = await Promise.all([
      Attempt.aggregate([
        { $match: { ...baseMatch, submittedAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$submittedAt" } },
            count: { $sum: 1 },
            avgScore: { $avg: "$percentage" },
          },
        },
      ]),
      Attempt.aggregate([
        { $match: baseMatch },
        {
          $lookup: {
            from: "exams",
            localField: "exam",
            foreignField: "_id",
            as: "examDoc",
          },
        },
        { $unwind: "$examDoc" },
        {
          $group: {
            _id: "$examDoc.subject",
            attempts: { $sum: 1 },
            avgScore: { $avg: "$percentage" },
          },
        },
        { $sort: { attempts: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const dailyMap = new Map<string, { count: number; avgScore: number }>(
      dailyAgg.map((d) => [d._id, { count: d.count, avgScore: Math.round(d.avgScore || 0) }])
    );
    const dailyTrend = buildLast7DaysSkeleton().map((day) => {
      const hit = dailyMap.get(day.key);
      return hit ? { ...day, count: hit.count, avgScore: hit.avgScore } : day;
    });

    const subjectBreakdown = subjectAgg.map((s) => ({
      subject: s._id as string,
      attempts: s.attempts as number,
      avgScore: Math.round(s.avgScore || 0),
    }));

    if (isAdmin) {
      const [students, exams, attempts, passedCount, flaggedAttempts, avgAgg, recentFlagged] =
        await Promise.all([
          User.countDocuments({ role: "student" }),
          Exam.countDocuments(),
          Attempt.countDocuments({ status: "submitted" }),
          Attempt.countDocuments({ status: "submitted", passed: true }),
          Attempt.countDocuments({ status: "submitted", warningCount: { $gt: 0 } }),
          Attempt.aggregate([
            { $match: { status: "submitted" } },
            { $group: { _id: null, v: { $avg: "$percentage" } } },
          ]),
          Attempt.find({ status: "submitted", warningCount: { $gt: 0 } })
            .populate("student", "name email")
            .populate("exam", "title")
            .sort({ submittedAt: -1 })
            .limit(5),
        ]);

      return res.json({
        stats: {
          students,
          exams,
          attempts,
          average: Math.round(avgAgg[0]?.v || 0),
          passRate: attempts ? Math.round((passedCount / attempts) * 100) : 0,
          flaggedAttempts,
          dailyTrend,
          subjectBreakdown,
          recentFlagged,
        },
      });
    }

    const [available, attempts, passed, avgAgg] = await Promise.all([
      Exam.countDocuments({ status: "published" }),
      Attempt.countDocuments({ student: req.user!.id, status: "submitted" }),
      Attempt.countDocuments({ student: req.user!.id, status: "submitted", passed: true }),
      Attempt.aggregate([
        { $match: baseMatch },
        {
          $group: {
            _id: null,
            avgPct: { $avg: "$percentage" },
            avgTrust: { $avg: "$trustScore" },
          },
        },
      ]),
    ]);

    res.json({
      stats: {
        available,
        attempts,
        passed,
        average: Math.round(avgAgg[0]?.avgPct || 0),
        avgTrustScore: attempts ? Math.round(avgAgg[0]?.avgTrust ?? 100) : 100,
        dailyTrend,
        subjectBreakdown,
      },
    });
  })
);

export default router;
