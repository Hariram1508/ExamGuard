export interface ValidatedExamPayload {
  title: string;
  description: string;
  subject: string;
  durationMinutes: number;
  passingPercentage: number;
  negativeMarking: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  scheduledStart: Date | null;
  scheduledEnd: Date | null;
  proctoring: {
    enabled: boolean;
    maxWarnings: number;
    requireFullscreen: boolean;
    blockCopyPaste: boolean;
  };
  questions: Array<{
    prompt: string;
    options: string[];
    correctAnswer: number;
    marks: number;
    explanation: string;
  }>;
  totalMarks: number;
}

export function validateExamPayload(body: Record<string, unknown>): {
  error?: string;
  data?: ValidatedExamPayload;
} {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const durationMinutes = Number(body.durationMinutes);
  const passingPercentage = body.passingPercentage !== undefined ? Number(body.passingPercentage) : 50;
  const negativeMarking = body.negativeMarking !== undefined ? Number(body.negativeMarking) : 0;

  if (title.length < 3) return { error: "Exam title must be at least 3 characters." };
  if (!subject) return { error: "Subject is required." };
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    return { error: "Duration must be an integer between 1 and 300 minutes." };
  }
  if (Number.isNaN(passingPercentage) || passingPercentage < 1 || passingPercentage > 100) {
    return { error: "Passing percentage must be between 1 and 100." };
  }
  if (Number.isNaN(negativeMarking) || negativeMarking < 0 || negativeMarking > 10) {
    return { error: "Negative marking must be between 0 and 10." };
  }

  let scheduledStart: Date | null = null;
  let scheduledEnd: Date | null = null;
  if (body.scheduledStart) {
    scheduledStart = new Date(String(body.scheduledStart));
    if (Number.isNaN(scheduledStart.getTime())) return { error: "Invalid scheduled start date." };
  }
  if (body.scheduledEnd) {
    scheduledEnd = new Date(String(body.scheduledEnd));
    if (Number.isNaN(scheduledEnd.getTime())) return { error: "Invalid scheduled end date." };
  }
  if (scheduledStart && scheduledEnd && scheduledEnd <= scheduledStart) {
    return { error: "Scheduled end time must be after start time." };
  }

  const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
  if (!rawQuestions.length) {
    return { error: "Add at least one question to the exam." };
  }

  const questions: ValidatedExamPayload["questions"] = [];
  for (let idx = 0; idx < rawQuestions.length; idx++) {
    const q = rawQuestions[idx] as Record<string, unknown>;
    const prompt = typeof q?.prompt === "string" ? q.prompt.trim() : "";
    const rawOptions = Array.isArray(q?.options) ? q.options : [];
    const options = rawOptions.map((o) => String(o ?? "").trim());
    const correctAnswer = Number(q?.correctAnswer);
    const marks = q?.marks !== undefined ? Number(q.marks) : 1;
    const explanation = typeof q?.explanation === "string" ? q.explanation.trim() : "";

    if (prompt.length < 3) {
      return { error: `Question ${idx + 1}: prompt must be at least 3 characters.` };
    }
    if (options.length < 2 || options.length > 6 || options.some((o) => !o)) {
      return { error: `Question ${idx + 1}: provide 2 to 6 non-empty options.` };
    }
    if (!Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer >= options.length) {
      return { error: `Question ${idx + 1}: select a valid correct option.` };
    }
    if (Number.isNaN(marks) || marks < 1 || marks > 100) {
      return { error: `Question ${idx + 1}: marks must be between 1 and 100.` };
    }

    questions.push({ prompt, options, correctAnswer, marks, explanation });
  }

  const rawProctor = (body.proctoring as Record<string, unknown>) || {};
  const maxWarnings = rawProctor.maxWarnings !== undefined ? Number(rawProctor.maxWarnings) : 3;
  const proctoring = {
    enabled: rawProctor.enabled !== undefined ? Boolean(rawProctor.enabled) : true,
    maxWarnings: Number.isInteger(maxWarnings) && maxWarnings >= 1 && maxWarnings <= 20 ? maxWarnings : 3,
    requireFullscreen:
      rawProctor.requireFullscreen !== undefined ? Boolean(rawProctor.requireFullscreen) : true,
    blockCopyPaste:
      rawProctor.blockCopyPaste !== undefined ? Boolean(rawProctor.blockCopyPaste) : true,
  };

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

  return {
    data: {
      title,
      description,
      subject,
      durationMinutes,
      passingPercentage,
      negativeMarking,
      shuffleQuestions: Boolean(body.shuffleQuestions),
      shuffleOptions: Boolean(body.shuffleOptions),
      scheduledStart,
      scheduledEnd,
      proctoring,
      questions,
      totalMarks,
    },
  };
}
