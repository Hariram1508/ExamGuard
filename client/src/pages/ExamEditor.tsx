import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { api, getErrorMessage } from "../lib/api";

interface EditableQuestion {
  prompt: string;
  options: string[];
  correctAnswer: number;
  marks: number;
  explanation: string;
}

const emptyQuestion = (): EditableQuestion => ({
  prompt: "",
  options: ["", "", "", ""],
  correctAnswer: 0,
  marks: 1,
  explanation: "",
});

function toDatetimeLocal(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function ExamEditor() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Computer Science");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passingPercentage, setPassingPercentage] = useState(50);
  const [negativeMarking, setNegativeMarking] = useState(0);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [scheduledStart, setScheduledStart] = useState("");
  const [scheduledEnd, setScheduledEnd] = useState("");
  const [proctoring, setProctoring] = useState({
    enabled: true,
    maxWarnings: 3,
    requireFullscreen: true,
    blockCopyPaste: true,
  });
  const [questions, setQuestions] = useState<EditableQuestion[]>([emptyQuestion()]);

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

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
        setPassingPercentage(e.passingPercentage ?? 50);
        setNegativeMarking(e.negativeMarking ?? 0);
        setShuffleQuestions(Boolean(e.shuffleQuestions));
        setShuffleOptions(Boolean(e.shuffleOptions));
        setScheduledStart(toDatetimeLocal(e.scheduledStart));
        setScheduledEnd(toDatetimeLocal(e.scheduledEnd));
        if (e.proctoring) setProctoring(e.proctoring);
        if (e.questions?.length) {
          setQuestions(
            e.questions.map((q: EditableQuestion) => ({
              prompt: q.prompt,
              options: q.options,
              correctAnswer: q.correctAnswer ?? 0,
              marks: q.marks || 1,
              explanation: q.explanation || "",
            }))
          );
        }
      })
      .catch((err) => setError(getErrorMessage(err, "Unable to load exam")));
  }, [id]);

  const updateQuestion = (idx: number, patch: Partial<EditableQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const addOption = (qIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx && q.options.length < 6 ? { ...q, options: [...q.options, ""] } : q
      )
    );
  };

  const removeOption = (qIdx: number, optIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx || q.options.length <= 2) return q;
        const nextOptions = q.options.filter((_, j) => j !== optIdx);
        const nextCorrect =
          q.correctAnswer === optIdx
            ? 0
            : q.correctAnswer > optIdx
              ? q.correctAnswer - 1
              : q.correctAnswer;
        return { ...q, options: nextOptions, correctAnswer: nextCorrect };
      })
    );
  };

  const handleBulkImport = () => {
    setImportMessage("");
    const raw = importText.trim();
    if (!raw) return;

    try {
      let parsed: EditableQuestion[] = [];
      if (raw.startsWith("[")) {
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) throw new Error("JSON must be an array of questions.");
        parsed = arr.map((item) => ({
          prompt: String(item.prompt || ""),
          options: Array.isArray(item.options) ? item.options.map(String) : ["", ""],
          correctAnswer: Number(item.correctAnswer || 0),
          marks: Number(item.marks || 1),
          explanation: String(item.explanation || ""),
        }));
      } else {
        // CSV format: prompt | opt1 | opt2 | opt3 | opt4 | correctIndex(0-based) | marks | explanation
        const lines = raw.split(/\r?\n/).filter((l) => l.trim());
        parsed = lines.map((line) => {
          const cols = line.split("|").map((c) => c.trim());
          if (cols.length < 5) {
            throw new Error(
              "Pipe-separated lines need: Prompt | OptA | OptB | OptC | OptD | CorrectIndex | Marks | Explanation"
            );
          }
          const [prompt, o1, o2, o3, o4, correctStr, marksStr, explanation] = cols;
          const options = [o1, o2, o3, o4].filter(Boolean);
          return {
            prompt,
            options,
            correctAnswer: Number(correctStr || 0),
            marks: Number(marksStr || 1),
            explanation: explanation || "",
          };
        });
      }

      if (!parsed.length) throw new Error("No questions found to import.");
      setQuestions((prev) =>
        prev.length === 1 && !prev[0].prompt.trim() ? parsed : [...prev, ...parsed]
      );
      setImportText("");
      setShowImport(false);
      setImportMessage(`Imported ${parsed.length} question(s).`);
    } catch (err) {
      setImportMessage(err instanceof Error ? err.message : "Invalid import format");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      title,
      subject,
      description,
      durationMinutes,
      passingPercentage,
      negativeMarking,
      shuffleQuestions,
      shuffleOptions,
      scheduledStart: scheduledStart ? new Date(scheduledStart).toISOString() : null,
      scheduledEnd: scheduledEnd ? new Date(scheduledEnd).toISOString() : null,
      proctoring,
      questions,
    };
    try {
      if (isEdit && id) {
        await api.put(`/exams/${id}`, payload);
      } else {
        await api.post("/exams", payload);
      }
      navigate("/exams");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save exam"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl pb-12">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">
            {isEdit ? "Edit examination" : "Create examination"}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Configure questions, grading rules, scheduling, and ExamGuard proctoring.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowImport((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-bold text-indigo-600 transition hover:bg-indigo-50"
        >
          <Upload size={16} /> Bulk import questions
        </button>
      </div>

      {importMessage && (
        <div className="mb-4 rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700">
          {importMessage}
        </div>
      )}

      {showImport && (
        <div className="mb-6 rounded-2xl border border-indigo-100 bg-white p-6 shadow-soft">
          <h2 className="font-extrabold">Bulk import (JSON or Pipe-separated)</h2>
          <p className="mt-1 text-xs text-slate-500">
            Paste a JSON array or lines like:{" "}
            <code>
              What is 2+2? | 2 | 3 | 4 | 5 | 2 | 1 | Basic arithmetic
            </code>
          </p>
          <textarea
            className="field font-mono text-xs"
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"prompt":"Capital of India?","options":["Mumbai","New Delhi","Chennai","Kolkata"],"correctAnswer":1,"marks":1,"explanation":"New Delhi is the capital."}]'
          />
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleBulkImport}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
            >
              Parse & append questions
            </button>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
        <h2 className="mb-4 font-extrabold">Exam details & grading</h2>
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
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
          </label>
          <label className="text-sm font-bold">
            Passing percentage (%)
            <input
              className="field"
              type="number"
              min={1}
              max={100}
              value={passingPercentage}
              onChange={(e) => setPassingPercentage(Number(e.target.value))}
            />
          </label>
          <label className="text-sm font-bold">
            Negative marks per wrong answer
            <input
              className="field"
              type="number"
              min={0}
              max={10}
              step={0.25}
              value={negativeMarking}
              onChange={(e) => setNegativeMarking(Number(e.target.value))}
            />
          </label>
          <label className="text-sm font-bold">
            Scheduled start (optional)
            <input
              className="field"
              type="datetime-local"
              value={scheduledStart}
              onChange={(e) => setScheduledStart(e.target.value)}
            />
          </label>
          <label className="text-sm font-bold">
            Scheduled end (optional)
            <input
              className="field"
              type="datetime-local"
              value={scheduledEnd}
              onChange={(e) => setScheduledEnd(e.target.value)}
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

        <div className="mt-5 flex flex-wrap gap-6 text-sm font-semibold">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
            />
            Shuffle question order
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
            />
            Shuffle answer options
          </label>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-indigo-100 bg-white p-6 shadow-soft">
        <div className="mb-4 flex items-center gap-2 font-extrabold text-indigo-900">
          <ShieldCheck className="text-indigo-600" size={18} /> ExamGuard Proctoring Settings
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={proctoring.enabled}
              onChange={(e) =>
                setProctoring((p) => ({ ...p, enabled: e.target.checked }))
              }
            />
            Enable live proctoring & tab-switch guard
          </label>
          <label className="text-sm font-bold">
            Max warnings before auto-submit
            <input
              className="field"
              type="number"
              min={1}
              max={20}
              disabled={!proctoring.enabled}
              value={proctoring.maxWarnings}
              onChange={(e) =>
                setProctoring((p) => ({ ...p, maxWarnings: Number(e.target.value) }))
              }
            />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              disabled={!proctoring.enabled}
              checked={proctoring.requireFullscreen}
              onChange={(e) =>
                setProctoring((p) => ({ ...p, requireFullscreen: e.target.checked }))
              }
            />
            Enforce fullscreen mode
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              disabled={!proctoring.enabled}
              checked={proctoring.blockCopyPaste}
              onChange={(e) =>
                setProctoring((p) => ({ ...p, blockCopyPaste: e.target.checked }))
              }
            />
            Block copy / paste / right-click
          </label>
        </div>
      </div>

      {questions.map((q, i) => (
        <div key={i} className="mt-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <b className="text-sm uppercase tracking-wider text-indigo-600">
              Question {i + 1}
            </b>
            {questions.length > 1 && (
              <button
                type="button"
                onClick={() => setQuestions((prev) => prev.filter((_, idx) => idx !== i))}
                className="text-rose-500 hover:text-rose-700"
              >
                <Trash2 size={17} />
              </button>
            )}
          </div>

          <textarea
            required
            minLength={3}
            className="field"
            placeholder="Enter question prompt"
            value={q.prompt}
            onChange={(e) => updateQuestion(i, { prompt: e.target.value })}
          />

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {q.options.map((opt, j) => (
              <div key={j} className="text-xs font-bold text-slate-500">
                <div className="flex items-center justify-between">
                  <span>
                    Option {String.fromCharCode(65 + j)}{" "}
                    {q.correctAnswer === j && (
                      <span className="text-emerald-600">(Correct)</span>
                    )}
                  </span>
                  {q.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(i, j)}
                      className="text-[11px] text-rose-500 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="radio"
                    name={`correct-${i}`}
                    checked={q.correctAnswer === j}
                    onChange={() => updateQuestion(i, { correctAnswer: j })}
                  />
                  <input
                    className="w-full rounded-lg border border-slate-200 p-2.5 text-sm font-normal text-slate-800 outline-none focus:border-indigo-500"
                    required
                    value={opt}
                    onChange={(e) =>
                      updateQuestion(i, {
                        options: q.options.map((v, k) => (k === j ? e.target.value : v)),
                      })
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {q.options.length < 6 && (
            <button
              type="button"
              onClick={() => addOption(i)}
              className="mt-3 text-xs font-bold text-indigo-600 hover:underline"
            >
              + Add option
            </button>
          )}

          <div className="mt-4 grid gap-4 md:grid-cols-[120px_1fr]">
            <label className="text-xs font-bold text-slate-500">
              Marks
              <input
                type="number"
                min={1}
                max={100}
                className="field"
                value={q.marks}
                onChange={(e) => updateQuestion(i, { marks: Number(e.target.value) })}
              />
            </label>
            <label className="text-xs font-bold text-slate-500">
              Answer explanation (shown in review)
              <input
                className="field font-normal"
                placeholder="Optional explanation for students..."
                value={q.explanation}
                onChange={(e) => updateQuestion(i, { explanation: e.target.value })}
              />
            </label>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
        className="mt-4 flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-bold text-indigo-600 transition hover:bg-indigo-50"
      >
        <Plus size={17} /> Add question
      </button>

      {error && <p className="mt-4 text-sm font-semibold text-rose-600">{error}</p>}

      <div className="mt-6 flex gap-3">
        <button
          disabled={saving}
          className="rounded-xl bg-indigo-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "Saving..." : isEdit ? "Update examination" : "Save as draft"}
        </button>
        <button
          type="button"
          onClick={() => navigate("/exams")}
          className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 font-bold text-slate-600 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
