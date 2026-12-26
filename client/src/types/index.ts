export interface User {
  id: string;
  name: string;
  email: string;
  role: "admin" | "student";
}

export interface ProctoringConfig {
  enabled: boolean;
  maxWarnings: number;
  requireFullscreen: boolean;
  blockCopyPaste: boolean;
}

export interface Question {
  _id?: string;
  prompt: string;
  options: string[];
  correctAnswer?: number;
  marks: number;
  explanation?: string;
}

export interface MyAttemptSummary {
  _id: string;
  status: "in_progress" | "submitted";
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  warningCount: number;
}

export interface Exam {
  _id: string;
  title: string;
  description?: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  passingPercentage: number;
  negativeMarking: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  proctoring: ProctoringConfig;
  status: "draft" | "published";
  questions: Question[];
  attemptCount?: number;
  myAttempt?: MyAttemptSummary | null;
  createdAt?: string;
}

export type ViolationType =
  | "tab_switch"
  | "window_blur"
  | "fullscreen_exit"
  | "copy_paste"
  | "devtools";

export interface Violation {
  type: ViolationType;
  timestamp: string;
  details?: string;
}

export interface AttemptAnswer {
  questionId: string;
  selectedAnswer: number;
  isCorrect: boolean;
  marksAwarded: number;
}

export interface Attempt {
  _id: string;
  exam: Exam | { _id: string; title: string; subject: string; passingPercentage?: number };
  student?: { _id?: string; name: string; email: string };
  status: "in_progress" | "submitted";
  answers: AttemptAnswer[];
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  startedAt: string;
  submittedAt?: string;
  autoSubmitted: boolean;
  autoSubmitReason?: string;
  violations: Violation[];
  warningCount: number;
  trustScore: number;
}

export interface DailyTrendPoint {
  key: string;
  label: string;
  count: number;
  avgScore: number;
}

export interface SubjectBreakdown {
  subject: string;
  attempts: number;
  avgScore: number;
}

export interface DashboardStats {
  students?: number;
  exams?: number;
  available?: number;
  attempts?: number;
  passed?: number;
  average?: number;
  passRate?: number;
  flaggedAttempts?: number;
  avgTrustScore?: number;
  dailyTrend?: DailyTrendPoint[];
  subjectBreakdown?: SubjectBreakdown[];
  recentFlagged?: Attempt[];
}
