import mongoose, { Schema, Types } from "mongoose";

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  role: "admin" | "student";
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, lowercase: true, trim: true, required: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["admin", "student"], default: "student" },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>("User", userSchema);

export interface IQuestion {
  _id: Types.ObjectId;
  type: "mcq" | "descriptive";
  prompt: string;
  options: string[];
  correctAnswer: number;
  marks: number;
  explanation?: string;
}

const questionSchema = new Schema<IQuestion>({
  type: { type: String, enum: ["mcq", "descriptive"], default: "mcq" },
  prompt: { type: String, required: true, trim: true },
  options: { type: [String], default: [] },
  correctAnswer: { type: Number, default: 0 },
  marks: { type: Number, default: 1, min: 1 },
  explanation: { type: String, default: "", trim: true },
});

export interface IExam {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  passPercentage: number;
  negativeMarking: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  requireFullscreen: boolean;
  requireWebcam: boolean;
  maxViolations: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  status: "draft" | "published";
  questions: IQuestion[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const examSchema = new Schema<IExam>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    subject: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 300 },
    totalMarks: { type: Number, default: 0 },
    passPercentage: { type: Number, default: 40, min: 0, max: 100 },
    negativeMarking: { type: Number, default: 0, min: 0 },
    shuffleQuestions: { type: Boolean, default: false },
    shuffleOptions: { type: Boolean, default: false },
    requireFullscreen: { type: Boolean, default: true },
    requireWebcam: { type: Boolean, default: false },
    maxViolations: { type: Number, default: 3, min: 1, max: 20 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    questions: { type: [questionSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const Exam = mongoose.model<IExam>("Exam", examSchema);

export type ViolationType =
  | "tab_switch"
  | "window_blur"
  | "fullscreen_exit"
  | "copy_attempt"
  | "context_menu"
  | "shortcut_blocked";

export interface IViolation {
  type: ViolationType;
  message: string;
  occurredAt: Date;
}

export interface IAnswer {
  questionId: Types.ObjectId;
  selectedAnswer: number;
  textAnswer?: string;
  isCorrect: boolean;
  marksAwarded: number;
  pendingReview?: boolean;
  feedback?: string;
}

export interface ISnapshot {
  imageData: string;
  trigger: "exam_start" | "periodic" | "violation";
  capturedAt: Date;
}

export interface IAttempt {
  _id: Types.ObjectId;
  exam: Types.ObjectId;
  student: Types.ObjectId;
  status: "in_progress" | "submitted" | "auto_submitted";
  answers: IAnswer[];
  draftAnswers: Map<string, number>;
  draftTextAnswers: Map<string, string>;
  needsGrading: boolean;
  snapshots: ISnapshot[];
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date | null;
  submitReason?: "manual" | "timer_expired" | "max_violations" | "proctor_forced";
  violations: IViolation[];
  violationCount: number;
  trustScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const snapshotSchema = new Schema<ISnapshot>(
  {
    imageData: { type: String, required: true },
    trigger: {
      type: String,
      enum: ["exam_start", "periodic", "violation"],
      default: "periodic",
    },
    capturedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const violationSchema = new Schema<IViolation>(
  {
    type: {
      type: String,
      enum: [
        "tab_switch",
        "window_blur",
        "fullscreen_exit",
        "copy_attempt",
        "context_menu",
        "shortcut_blocked",
      ],
      required: true,
    },
    message: { type: String, default: "" },
    occurredAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attemptSchema = new Schema<IAttempt>(
  {
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["in_progress", "submitted", "auto_submitted"],
      default: "in_progress",
    },
    answers: [
      {
        questionId: Schema.Types.ObjectId,
        selectedAnswer: Number,
        textAnswer: { type: String, default: "" },
        isCorrect: Boolean,
        marksAwarded: Number,
        pendingReview: { type: Boolean, default: false },
        feedback: { type: String, default: "" },
      },
    ],
    draftAnswers: { type: Map, of: Number, default: () => new Map() },
    draftTextAnswers: { type: Map, of: String, default: () => new Map() },
    needsGrading: { type: Boolean, default: false },
    snapshots: { type: [snapshotSchema], default: [] },
    score: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    submitReason: {
      type: String,
      enum: ["manual", "timer_expired", "max_violations", "proctor_forced"],
      default: "manual",
    },
    violations: { type: [violationSchema], default: [] },
    violationCount: { type: Number, default: 0 },
    trustScore: { type: Number, default: 100, min: 0, max: 100 },
  },
  { timestamps: true }
);

attemptSchema.index({ exam: 1, student: 1 }, { unique: true });

export const Attempt = mongoose.model<IAttempt>("Attempt", attemptSchema);
