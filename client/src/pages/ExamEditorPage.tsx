import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import api from "../api";
import type { QuestionForm } from "../types";

const emptyQuestion = (): QuestionForm => ({
  type: "mcq",
  prompt: "",
  options: ["", "", "", ""],
  correctAnswer: 0,
  marks: 1,
  explanation: "",
});

function toLocalDatetimeInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function ExamEditorPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Computer Science");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passPercentage, setPassPercentage] = useState(40);
  const [negativeMarking, setNegativeMarking] = useState(0);
  const [maxViolations, setMaxViolations] = useState(3);
  const [requireFullscreen, setRequireFullscreen] = useState(true);
  const [requireWebcam, setRequireWebcam] = useState(false);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [questions, setQuestions] = useState<QuestionForm[]>([emptyQuestion()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [aiTopic, setAiTopic] = useState("");
  const [aiDifficulty, setAiDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [aiCount, setAiCount] = useState(3);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");

  const generateAIQuestions = async () => {
    if (!aiTopic.trim()) return;
    setAiBusy(true);
    setAiNote("");
    try {
      const res = await api.post("/ai/generate-questions", {
        topic: aiTopic,
        difficulty: aiDifficulty,
        count: aiCount,
      });
      const generated: QuestionForm[] = res.data.questions || [];
      setQuestions((prev) => [
        ...prev.filter((q) => q.prompt.trim().length > 0),
        ...generated,
      ]);
      setAiNote(
        `Added ${generated.length} question(s) via ${
          res.data.source === "gemini" ? "Gemini AI" : "built-in template generator"
        }.${res.data.note ? ` ${res.data.note}` : ""}`
      );
      setAiTopic("");
    } catch (err: any) {
      setAiNote(err.response?.data?.message || "Unable to generate questions");
    } finally {
      setAiBusy(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    api
      .get(`/exams/${id}`)
      .then((res) => {
        const e = res.data.exam;
        setTitle(e.title || "");
        setSubject(e.subject || "");
        setDescription(e.description || "");
        setDurationMinutes(e.durationMinutes || 30);
        setPassPercentage(e.passPercentage ?? 40);
        setNegativeMarking(e.negativeMarking ?? 0);
        setMaxViolations(e.maxViolations ?? 3);
        setRequireFullscreen(e.requireFullscreen ?? true);
        setRequireWebcam(Boolean(e.requireWebcam));
        setShuffleQuestions(e.shuffleQuestions ?? false);
        setShuffleOptions(e.shuffleOptions ?? false);
        setStartsAt(toLocalDatetimeInput(e.startsAt));
        setEndsAt(toLocalDatetimeInput(e.endsAt));
        setQuestions(
          e.questions?.length
            ? e.questions.map((q: any) => ({
                type: q.type || "mcq",
                prompt: q.prompt,
                options: q.options || [],
                correctAnswer: q.correctAnswer ?? 0,
                marks: q.marks,
                explanation: q.explanation || "",
              }))
            : [emptyQuestion()]
        );
      })
      .catch((err) => setError(err.response?.data?.message || "Unable to load exam"));
  }, [id]);

  const updateQuestion = (idx: number, patch: Partial<QuestionForm>) =>
    setQuestions((list) => list.map((q, i) => (i === idx ? { ...q, ...patch } : q)));

  const addOption = (idx: number) =>
    setQuestions((list) =>
      list.map((q, i) =>
        i === idx && q.options.length < 6 ? { ...q, options: [...q.options, ""] } : q
      )
    );

  const removeOption = (qIdx: number, optIdx: number) =>
    setQuestions((list) =>
      list.map((q, i) => {
        if (i !== qIdx || q.options.length <= 2) return q;
        const nextOptions = q.options.filter((_, k) => k !== optIdx);
        const nextCorrect =
          q.correctAnswer >= nextOptions.length
            ? nextOptions.length - 1
            : q.correctAnswer === optIdx
            ? 0
            : q.correctAnswer > optIdx
            ? q.correctAnswer - 1
            : q.correctAnswer;
        return { ...q, options: nextOptions, correctAnswer: nextCorrect };
      })
    );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      title,
      subject,
      description,
      durationMinutes: Number(durationMinutes),
      passPercentage: Number(passPercentage),
      negativeMarking: Number(negativeMarking),
      maxViolations: Number(maxViolations),
      requireFullscreen,
      requireWebcam,
      shuffleQuestions,
      shuffleOptions,
      startsAt: startsAt ? new Date(startsAt).toISOString() : null,
      endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      questions: questions.map((q) => ({
        type: q.type || "mcq",
        prompt: q.prompt,
        options: q.type === "descriptive" ? [] : q.options,
        correctAnswer: q.type === "descriptive" ? 0 : q.correctAnswer,
        marks: Number(q.marks || 1),
        explanation: q.explanation || "",
      })),
    };

    try {
      if (isEdit) {
        await api.put(`/exams/${id}`, payload);
      } else {
        await api.post("/exams", payload);
      }
      navigate("/exams");
    } catch (err: any) {
      setError(err.response?.data?.message || "Unable to save exam");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-extrabold">
        {isEdit ? "Edit examination" : "Create examination"}
      </h1>
      <p className="mb-7 mt-2 text-sm text-slate-500">
        Configure schedule, anti-cheat rules, scoring, and MCQ questions with explanations.
      </p>

      <div className="rounded-2xl bg-white p-6 shadow-soft">
        <h2 className="mb-4 text-lg font-extrabold">Exam details &amp; rules</h2>
        <label className="block text-sm font-bold">
          Exam title
          <input
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
          />
        </label>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-bold">
            Subject
            <input
              className="field"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </label>
          <label className="text-sm font-bold">
            Duration (minutes)
            <input
              className="field"
              type="number"
              min={1}
              max={300}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(+e.target.value)}
            />
          </label>
        </div>

        <label className="mt-4 block text-sm font-bold">
          Description
          <textarea
            className="field"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-bold">
            Pass percentage (%)
            <input
              className="field"
              type="number"
              min={0}
              max={100}
              value={passPercentage}
              onChange={(e) => setPassPercentage(+e.target.value)}
            />
          </label>
          <label className="text-sm font-bold">
            Negative mark / wrong
            <input
              className="field"
              type="number"
              min={0}
              max={10}
              step="0.25"
              value={negativeMarking}
              onChange={(e) => setNegativeMarking(+e.target.value)}
            />
          </label>
          <label className="text-sm font-bold">
            Max warnings (auto-submit)
            <input
              className="field"
              type="number"
              min={1}
              max={20}
              value={maxViolations}
              onChange={(e) => setMaxViolations(+e.target.value)}
            />
          </label>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-bold">
            Opens at (optional)
            <input
              type="datetime-local"
              className="field"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </label>
          <label className="text-sm font-bold">
            Closes at (optional)
            <input
              type="datetime-local"
              className="field"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-5 text-sm font-semibold text-slate-700">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={requireFullscreen}
              onChange={(e) => setRequireFullscreen(e.target.checked)}
            />
            Require fullscreen &amp; proctoring
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={requireWebcam}
              onChange={(e) => setRequireWebcam(e.target.checked)}
            />
            Enable webcam snapshot proctoring
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
            />
            Shuffle questions
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
            />
            Shuffle options
          </label>
        </div>
      </div>

      {/* AI Question Generator Panel */}
      <div className="mt-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 p-5 shadow-soft">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-900">
          <Sparkles size={18} className="text-indigo-600" /> AI Question Generator
        </h2>
        <p className="mt-1 text-xs text-indigo-700">
          Enter any topic to auto-generate MCQs with explanations directly into this exam.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_130px_90px_auto]">
          <input
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder="e.g., React Hooks, SQL Joins, TCP/IP…"
            className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
          />
          <select
            value={aiDifficulty}
            onChange={(e) => setAiDifficulty(e.target.value as any)}
            className="rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs font-bold"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <input
            type="number"
            min={1}
            max={10}
            value={aiCount}
            onChange={(e) => setAiCount(+e.target.value)}
            className="rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-center text-sm font-bold"
          />
          <button
            type="button"
            disabled={aiBusy || !aiTopic.trim()}
            onClick={generateAIQuestions}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles size={14} /> {aiBusy ? "Generating…" : "Generate"}
          </button>
        </div>
        {aiNote && <p className="mt-2 text-xs font-semibold text-indigo-800">{aiNote}</p>}
      </div>

      {questions.map((q, qIdx) => (
        <div key={qIdx} className="mt-4 rounded-2xl bg-white p-6 shadow-soft">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <b className="text-base">Question {qIdx + 1}</b>
              <select
                value={q.type || "mcq"}
                onChange={(e) =>
                  updateQuestion(qIdx, {
                    type: e.target.value as "mcq" | "descriptive",
                    options:
                      e.target.value === "descriptive"
                        ? []
                        : q.options.length >= 2
                        ? q.options
                        : ["", "", "", ""],
                  })
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700"
              >
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="descriptive">Descriptive (Manual Grade)</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-500">
                Marks
                <input
                  type="number"
                  min={1}
                  className="ml-2 w-16 rounded-lg border px-2 py-1 text-center text-sm font-bold text-slate-800"
                  value={q.marks}
                  onChange={(e) => updateQuestion(qIdx, { marks: +e.target.value })}
                />
              </label>
              {questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setQuestions((list) => list.filter((_, i) => i !== qIdx))}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                  title="Delete question"
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          </div>

          <textarea
            required
            minLength={5}
            rows={2}
            className="field"
            placeholder="Enter question prompt…"
            value={q.prompt}
            onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
          />

          {q.type === "descriptive" ? (
            <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
              Students will see a text area to type their answer. You can grade it in the{" "}
              <b>Grading Queue</b> after submission.
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {q.options.map((opt, oIdx) => (
                  <div
                    key={oIdx}
                    className={`rounded-xl border p-3 ${
                      q.correctAnswer === oIdx
                        ? "border-emerald-400 bg-emerald-50/40"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-500">
                      <label className="inline-flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctAnswer === oIdx}
                          onChange={() => updateQuestion(qIdx, { correctAnswer: oIdx })}
                        />
                        Option {String.fromCharCode(65 + oIdx)}{" "}
                        {q.correctAnswer === oIdx && (
                          <span className="text-emerald-600">(Correct)</span>
                        )}
                      </label>
                      {q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeOption(qIdx, oIdx)}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <input
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      placeholder={`Enter option ${String.fromCharCode(65 + oIdx)}`}
                      value={opt}
                      onChange={(e) =>
                        updateQuestion(qIdx, {
                          options: q.options.map((v, k) => (k === oIdx ? e.target.value : v)),
                        })
                      }
                    />
                  </div>
                ))}
              </div>

              {q.options.length < 6 && (
                <button
                  type="button"
                  onClick={() => addOption(qIdx)}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  <Plus size={13} /> Add option
                </button>
              )}
            </>
          )}

          <label className="mt-4 block text-xs font-bold text-slate-500">
            Answer explanation (shown in result review)
            <input
              className="field text-sm"
              placeholder="Optional explanation for students after submission…"
              value={q.explanation || ""}
              onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
            />
          </label>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setQuestions((list) => [...list, emptyQuestion()])}
        className="mt-4 flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-bold text-indigo-600 hover:bg-indigo-50"
      >
        <Plus size={17} /> Add question
      </button>

      {error && (
        <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">
          {error}
        </p>
      )}

      <div className="mt-6 flex gap-3">
        <button
          disabled={saving}
          className="rounded-xl bg-indigo-600 px-6 py-3.5 font-bold text-white shadow-md hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "Saving…" : isEdit ? "Save changes" : "Save exam as draft"}
        </button>
        <button
          type="button"
          onClick={() => navigate("/exams")}
          className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 font-bold text-slate-600"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
