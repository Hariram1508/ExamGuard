export interface User {
  id: string;
  name: string;
  email: string;
  role: "admin" | "student";
}

export interface QuestionForm {
  _id?: string;
  type?: "mcq" | "descriptive";
  prompt: string;
  options: string[];
  correctAnswer: number;
  marks: number;
  explanation?: string;
}

export interface MyAttemptSummary {
  id: string;
  status: "in_progress" | "submitted" | "auto_submitted";
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  violationCount: number;
  trustScore: number;
}

export interface ExamItem {
  _id: string;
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
  requireWebcam?: boolean;
  maxViolations: number;
  startsAt?: string | null;
  endsAt?: string | null;
  status: "draft" | "published";
  questionCount?: number;
  attemptCount?: number;
  notStarted?: boolean;
  ended?: boolean;
  myAttempt?: MyAttemptSummary | null;
  questions?: QuestionForm[];
}

export interface ViolationLog {
  type: string;
  message: string;
  occurredAt: string;
}

export interface SnapshotLog {
  imageData: string;
  trigger: "exam_start" | "periodic" | "violation";
  capturedAt: string;
}

export interface AttemptItem {
  _id: string;
  status: "in_progress" | "submitted" | "auto_submitted";
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  needsGrading?: boolean;
  violationCount: number;
  trustScore: number;
  submitReason?: "manual" | "timer_expired" | "max_violations" | "proctor_forced";
  submittedAt: string;
  startedAt: string;
  exam?: {
    _id: string;
    title: string;
    subject: string;
    passPercentage?: number;
  };
  student?: {
    _id: string;
    name: string;
    email: string;
  };
  violations?: ViolationLog[];
  snapshots?: SnapshotLog[];
  examTitle?: string;
  subject?: string;
  passPercentage?: number;
  negativeMarking?: number;
  durationMinutes?: number;
}

export interface ReviewItem {
  questionId: string;
  type?: "mcq" | "descriptive";
  prompt: string;
  options: string[];
  marks: number;
  correctAnswer: number;
  explanation: string;
  selectedAnswer: number;
  textAnswer?: string;
  isCorrect: boolean;
  marksAwarded: number;
  pendingReview?: boolean;
  feedback?: string;
}
