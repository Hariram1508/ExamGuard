import mongoose, { Schema, Document, Types } from "mongoose";

export interface IQuestion {
  _id: Types.ObjectId;
  prompt: string;
  options: string[];
  correctAnswer: number;
  marks: number;
  explanation?: string;
}

export interface IProctoringConfig {
  enabled: boolean;
  maxWarnings: number;
  requireFullscreen: boolean;
  blockCopyPaste: boolean;
}

export interface IExam extends Document {
  title: string;
  description?: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  passingPercentage: number;
  negativeMarking: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  scheduledStart?: Date | null;
  scheduledEnd?: Date | null;
  proctoring: IProctoringConfig;
  status: "draft" | "published";
  questions: Types.DocumentArray<IQuestion & Types.Subdocument>;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestion>({
  prompt: { type: String, required: true, trim: true },
  options: { type: [String], required: true },
  correctAnswer: { type: Number, required: true },
  marks: { type: Number, default: 1, min: 1 },
  explanation: { type: String, default: "", trim: true },
});

const proctoringSchema = new Schema<IProctoringConfig>(
  {
    enabled: { type: Boolean, default: true },
    maxWarnings: { type: Number, default: 3, min: 1, max: 20 },
    requireFullscreen: { type: Boolean, default: true },
    blockCopyPaste: { type: Boolean, default: true },
  },
  { _id: false }
);

const examSchema = new Schema<IExam>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    subject: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 300 },
    totalMarks: { type: Number, default: 0 },
    passingPercentage: { type: Number, default: 50, min: 1, max: 100 },
    negativeMarking: { type: Number, default: 0, min: 0 },
    shuffleQuestions: { type: Boolean, default: false },
    shuffleOptions: { type: Boolean, default: false },
    scheduledStart: { type: Date, default: null },
    scheduledEnd: { type: Date, default: null },
    proctoring: { type: proctoringSchema, default: () => ({}) },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    questions: [questionSchema],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const Exam = mongoose.model<IExam>("Exam", examSchema);
