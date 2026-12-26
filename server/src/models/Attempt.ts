import mongoose, { Schema, Document, Types } from "mongoose";

export type ViolationType =
  | "tab_switch"
  | "window_blur"
  | "fullscreen_exit"
  | "copy_paste"
  | "devtools";

export interface IViolation {
  type: ViolationType;
  timestamp: Date;
  details?: string;
}

export interface IAttemptAnswer {
  questionId: Types.ObjectId;
  selectedAnswer: number;
  isCorrect: boolean;
  marksAwarded: number;
}

export interface IDraftAnswer {
  questionId: Types.ObjectId;
  selectedAnswer: number;
}

export interface IAttempt extends Document {
  exam: Types.ObjectId;
  student: Types.ObjectId;
  status: "in_progress" | "submitted";
  answers: IAttemptAnswer[];
  draftAnswers: IDraftAnswer[];
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  startedAt: Date;
  submittedAt?: Date;
  autoSubmitted: boolean;
  autoSubmitReason?: string;
  violations: IViolation[];
  warningCount: number;
  trustScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const violationSchema = new Schema<IViolation>(
  {
    type: {
      type: String,
      enum: ["tab_switch", "window_blur", "fullscreen_exit", "copy_paste", "devtools"],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    details: { type: String, default: "" },
  },
  { _id: false }
);

const attemptSchema = new Schema<IAttempt>(
  {
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["in_progress", "submitted"], default: "in_progress" },
    answers: [
      {
        questionId: Schema.Types.ObjectId,
        selectedAnswer: Number,
        isCorrect: Boolean,
        marksAwarded: Number,
      },
    ],
    draftAnswers: [
      {
        questionId: Schema.Types.ObjectId,
        selectedAnswer: Number,
      },
    ],
    score: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date },
    autoSubmitted: { type: Boolean, default: false },
    autoSubmitReason: { type: String, default: "" },
    violations: { type: [violationSchema], default: [] },
    warningCount: { type: Number, default: 0 },
    trustScore: { type: Number, default: 100 },
  },
  { timestamps: true }
);

attemptSchema.index({ exam: 1, student: 1 }, { unique: true });

export const Attempt = mongoose.model<IAttempt>("Attempt", attemptSchema);
