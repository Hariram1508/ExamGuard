import { Router } from "express";
import mongoose from "mongoose";
import { Attempt, Exam } from "../models.js";
import { admin, asyncRoute, auth } from "../middleware/auth.js";
import { aiGenerateSchema } from "../validation/schemas.js";

const router = Router();

function buildLocalFallbackQuestions(topic: string, difficulty: string, count: number) {
  const templates = [
    {
      prompt: `In ${topic} (${difficulty}), which practice most effectively improves reliability and maintainability?`,
      options: [
        "Skipping validation and relying on assumptions",
        "Using clear contracts, modular design, and automated tests",
        "Duplicating core logic across multiple files",
        "Hardcoding environment-specific values in source code",
      ],
      correctAnswer: 1,
      marks: 1,
      explanation: `Clear modular design, validation, and testing are core best practices in ${topic}.`,
    },
    {
      prompt: `When troubleshooting a performance bottleneck in ${topic}, what should you do first?`,
      options: [
        "Randomly rewrite the entire codebase",
        "Disable logging and error handling",
        "Measure and profile the actual bottleneck before optimizing",
        "Ignore latency until users report outages",
      ],
      correctAnswer: 2,
      marks: 1,
      explanation: "Always measure and profile first so optimizations target the real root cause.",
    },
    {
      prompt: `Which statement best describes a key principle of ${topic}?`,
      options: [
        "Tightly couple every component for fewer files",
        "Separate concerns so each module has one clear responsibility",
        "Store sensitive secrets directly in client bundles",
        "Avoid documenting interfaces and assumptions",
      ],
      correctAnswer: 1,
      marks: 1,
      explanation: "Separation of concerns makes systems easier to reason about, test, and scale.",
    },
    {
      prompt: `Which security measure is most important when building production features for ${topic}?`,
      options: [
        "Trusting all client-side input without checks",
        "Validating inputs server-side and enforcing least-privilege access",
        "Returning raw database stack traces to end users",
        "Using predictable static tokens",
      ],
      correctAnswer: 1,
      marks: 1,
      explanation: "Server-side validation and least privilege prevent most common vulnerabilities.",
    },
    {
      prompt: `For a ${difficulty}-level assessment in ${topic}, what indicates mastery of a concept?`,
      options: [
        "Memorizing definitions without knowing trade-offs",
        "Applying the concept accurately to solve unfamiliar problems",
        "Avoiding edge cases during implementation",
        "Relying only on copy-pasted snippets",
      ],
      correctAnswer: 1,
      marks: 1,
      explanation: "True mastery means understanding trade-offs and applying concepts to new scenarios.",
    },
  ];
  return Array.from({ length: count }, (_, idx) => ({
    type: "mcq" as const,
    ...templates[idx % templates.length],
  }));
}

async function generateWithGemini(topic: string, difficulty: string, count: number) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const prompt = `Generate exactly ${count} ${difficulty}-level multiple-choice questions about "${topic}".
Return ONLY a valid JSON array where each element has:
{"type":"mcq","prompt":"string","options":["A","B","C","D"],"correctAnswer":0,"marks":1,"explanation":"short explanation"}
correctAnswer must be an integer 0-3. Do not include markdown fences.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.5 },
      }),
    }
  );
  if (!res.ok) return null;
  const data: any = await res.json();
  const raw: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const cleaned = raw.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed) || !parsed.length) return null;
  return parsed.slice(0, count).map((q: any) => ({
    type: "mcq" as const,
    prompt: String(q.prompt || ""),
    options: Array.isArray(q.options) ? q.options.slice(0, 6).map(String) : ["A", "B", "C", "D"],
    correctAnswer: Number.isInteger(q.correctAnswer) ? q.correctAnswer : 0,
    marks: Number(q.marks || 1),
    explanation: String(q.explanation || ""),
  }));
}

// Admin: AI Question Generator
router.post(
  "/generate-questions",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const parsed = aiGenerateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid input" });
      return;
    }
    const { topic, difficulty, count } = parsed.data;
    try {
      const gemini = await generateWithGemini(topic, difficulty, count);
      if (gemini) {
        res.json({ source: "gemini", questions: gemini });
        return;
      }
    } catch {
      // Fall back cleanly if Gemini API key is missing or fails
    }
    res.json({
      source: "template",
      questions: buildLocalFallbackQuestions(topic, difficulty, count),
      note: "Set GEMINI_API_KEY in server/.env for live AI-generated questions.",
    });
  })
);

// Student/Admin: AI Weak-Area Study Coach
router.get(
  "/study-coach/:attemptId",
  auth,
  asyncRoute(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.attemptId)) {
      res.status(400).json({ message: "Invalid attempt ID" });
      return;
    }
    const attempt = await Attempt.findById(req.params.attemptId).lean();
    if (!attempt) {
      res.status(404).json({ message: "Attempt not found" });
      return;
    }
    if (req.user!.role !== "admin" && String(attempt.student) !== String(req.user!._id)) {
      res.status(403).json({ message: "Not authorized" });
      return;
    }
    const exam = await Exam.findById(attempt.exam).lean();
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }

    const ansMap = new Map(attempt.answers.map((a) => [String(a.questionId), a]));
    const missed = exam.questions
      .filter((q) => {
        const a = ansMap.get(String(q._id));
        return q.type !== "descriptive" && (!a || !a.isCorrect);
      })
      .map((q) => ({
        prompt: q.prompt,
        explanation: q.explanation || `Review the core concept behind: "${q.prompt}"`,
      }));

    const summary =
      missed.length === 0
        ? `Outstanding work in ${exam.subject}! You answered every auto-graded question correctly.`
        : attempt.percentage >= 70
        ? `Strong performance (${attempt.percentage}%) in ${exam.subject}. Focus on ${missed.length} missed question(s) below to reach mastery.`
        : `You scored ${attempt.percentage}% in ${exam.subject}. Spend 20–30 minutes revising the ${missed.length} weak area(s) highlighted below and retake practice tests.`;

    const actionPlan =
      missed.length === 0
        ? [
            `Attempt a harder timed exam in ${exam.subject}.`,
            "Challenge yourself with negative marking enabled.",
          ]
        : [
            `Review all ${missed.length} missed question explanations carefully.`,
            `Practice 5–10 flashcards on ${exam.subject} fundamentals.`,
            "Re-attempt timed mock tests focusing on accuracy before speed.",
          ];

    res.json({
      subject: exam.subject,
      scorePercentage: attempt.percentage,
      missedCount: missed.length,
      summary,
      weakAreas: missed.slice(0, 5),
      actionPlan,
    });
  })
);

export default router;
