import { Router } from "express";
import { Attempt, Exam, User } from "../models.js";
import { asyncRoute, auth } from "../middleware/auth.js";

const router = Router();

function buildLast7DaysKeys() {
  const days: { key: string; label: string }[] = [];
  const weekday = ["S", "M", "T", "W", "T", "F", "S"];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ key, label: weekday[d.getDay()] });
  }
  return days;
}

router.get(
  "/stats",
  auth,
  asyncRoute(async (req, res) => {
    const user = req.user!;
    const completedFilter = { status: { $in: ["submitted", "auto_submitted"] } };
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const dayKeys = buildLast7DaysKeys();

    if (user.role === "admin") {
      const [
        students,
        exams,
        attempts,
        flaggedAttempts,
        avgAgg,
        passAgg,
        trendAgg,
        subjectAgg,
        leaderboardAgg,
      ] = await Promise.all([
        User.countDocuments({ role: "student" }),
        Exam.countDocuments(),
        Attempt.countDocuments(completedFilter),
        Attempt.countDocuments({ ...completedFilter, violationCount: { $gt: 0 } }),
        Attempt.aggregate([
          { $match: completedFilter },
          { $group: { _id: null, avg: { $avg: "$percentage" } } },
        ]),
        Attempt.aggregate([
          { $match: completedFilter },
          {
            $group: {
              _id: null,
              passed: { $sum: { $cond: ["$passed", 1, 0] } },
              total: { $sum: 1 },
            },
          },
        ]),
        Attempt.aggregate([
          { $match: { ...completedFilter, submittedAt: { $gte: sevenDaysAgo } } },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$submittedAt" } },
              count: { $sum: 1 },
            },
          },
        ]),
        Attempt.aggregate([
          { $match: completedFilter },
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
              avgScore: { $avg: "$percentage" },
              attempts: { $sum: 1 },
            },
          },
          { $sort: { avgScore: -1 } },
          { $limit: 5 },
        ]),
        Attempt.aggregate([
          { $match: completedFilter },
          {
            $group: {
              _id: "$student",
              avgScore: { $avg: "$percentage" },
              attempts: { $sum: 1 },
            },
          },
          { $sort: { avgScore: -1, attempts: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: "users",
              localField: "_id",
              foreignField: "_id",
              as: "studentDoc",
            },
          },
          { $unwind: "$studentDoc" },
          {
            $project: {
              _id: 0,
              name: "$studentDoc.name",
              email: "$studentDoc.email",
              avgScore: { $round: ["$avgScore", 0] },
              attempts: 1,
            },
          },
        ]),
      ]);

      const trendMap = new Map<string, number>(trendAgg.map((t: any) => [t._id, t.count]));
      const trend = dayKeys.map((d) => ({
        date: d.key,
        label: d.label,
        count: trendMap.get(d.key) || 0,
      }));

      const passTotal = passAgg[0]?.total || 0;
      const passRate = passTotal ? Math.round((passAgg[0].passed / passTotal) * 100) : 0;

      res.json({
        stats: {
          students,
          exams,
          attempts,
          flaggedAttempts,
          average: Math.round(avgAgg[0]?.avg || 0),
          passRate,
        },
        trend,
        subjects: subjectAgg.map((s: any) => ({
          subject: s._id,
          avgScore: Math.round(s.avgScore || 0),
          attempts: s.attempts,
        })),
        leaderboard: leaderboardAgg,
      });
      return;
    }

    const [available, myAttempts, avgAgg, trendAgg] = await Promise.all([
      Exam.countDocuments({ status: "published" }),
      Attempt.countDocuments({ student: user._id, ...completedFilter }),
      Attempt.aggregate([
        { $match: { student: user._id, ...completedFilter } },
        {
          $group: {
            _id: null,
            avg: { $avg: "$percentage" },
            passed: { $sum: { $cond: ["$passed", 1, 0] } },
          },
        },
      ]),
      Attempt.aggregate([
        {
          $match: {
            student: user._id,
            ...completedFilter,
            submittedAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$submittedAt" } },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const trendMap = new Map<string, number>(trendAgg.map((t: any) => [t._id, t.count]));
    const trend = dayKeys.map((d) => ({
      date: d.key,
      label: d.label,
      count: trendMap.get(d.key) || 0,
    }));

    const passedCount = avgAgg[0]?.passed || 0;
    const passRate = myAttempts ? Math.round((passedCount / myAttempts) * 100) : 0;

    res.json({
      stats: {
        available,
        attempts: myAttempts,
        average: Math.round(avgAgg[0]?.avg || 0),
        passRate,
      },
      trend,
    });
  })
);

export default router;
