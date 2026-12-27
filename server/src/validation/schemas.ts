import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const questionSchema = z
  .object({
    type: z.enum(["mcq", "descriptive"]).optional().default("mcq"),
    prompt: z.string().trim().min(5, "Question prompt must be at least 5 characters"),
    options: z.array(z.string().trim()).optional().default([]),
    correctAnswer: z.number().int().min(0).optional().default(0),
    marks: z.number().min(1).max(100).default(1),
    explanation: z.string().trim().max(1000).optional().default(""),
  })
  .superRefine((q, ctx) => {
    if (q.type === "mcq") {
      if (q.options.length < 2 || q.options.length > 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "MCQ questions need 2 to 6 options",
        });
      }
      if (q.options.some((o) => !o)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Option text cannot be empty",
        });
      }
      if (q.correctAnswer >= q.options.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Correct answer index must match an existing option",
        });
      }
    }
  });

export const examSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().trim().max(1000).optional().default(""),
  subject: z.string().trim().min(2, "Subject is required").max(80),
  durationMinutes: z.number().int().min(1).max(300),
  passPercentage: z.number().min(0).max(100).optional().default(40),
  negativeMarking: z.number().min(0).max(10).optional().default(0),
  shuffleQuestions: z.boolean().optional().default(false),
  shuffleOptions: z.boolean().optional().default(false),
  requireFullscreen: z.boolean().optional().default(true),
  requireWebcam: z.boolean().optional().default(false),
  maxViolations: z.number().int().min(1).max(20).optional().default(3),
  startsAt: z.string().datetime().nullable().optional().or(z.literal("")),
  endsAt: z.string().datetime().nullable().optional().or(z.literal("")),
  questions: z.array(questionSchema).default([]),
});

export const importQuestionsSchema = z.object({
  questions: z.array(questionSchema).min(1, "Provide at least 1 valid question"),
});

export const violationSchema = z.object({
  type: z.enum([
    "tab_switch",
    "window_blur",
    "fullscreen_exit",
    "copy_attempt",
    "context_menu",
    "shortcut_blocked",
  ]),
  message: z.string().trim().max(240).optional().default(""),
});

export const submitAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        selectedAnswer: z.number().int().min(-1).max(10).optional().default(-1),
        textAnswer: z.string().max(5000).optional().default(""),
      })
    )
    .default([]),
  submitReason: z
    .enum(["manual", "timer_expired", "max_violations", "proctor_forced"])
    .optional()
    .default("manual"),
});

export const saveProgressSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(-1).max(10)).optional().default({}),
  textAnswers: z.record(z.string(), z.string().max(5000)).optional().default({}),
});

export const snapshotSchema = z.object({
  imageData: z
    .string()
    .min(20)
    .max(300000, "Snapshot too large")
    .refine((s) => s.startsWith("data:image/jpeg;base64,") || s.startsWith("data:image/webp;base64,"), {
      message: "Invalid image format",
    }),
  trigger: z.enum(["exam_start", "periodic", "violation"]).optional().default("periodic"),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  token: z.string().trim().min(6, "Reset token is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const gradeAttemptSchema = z.object({
  grades: z
    .array(
      z.object({
        questionId: z.string(),
        marksAwarded: z.number().min(0).max(100),
        feedback: z.string().max(500).optional().default(""),
      })
    )
    .min(1),
});

export const aiGenerateSchema = z.object({
  topic: z.string().trim().min(2, "Enter a topic").max(120),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
  count: z.number().int().min(1).max(10).optional().default(3),
});
