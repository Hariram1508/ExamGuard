import { Award, Printer, ShieldCheck, X } from "lucide-react";

interface CertificateModalProps {
  open: boolean;
  onClose: () => void;
  studentName: string;
  examTitle: string;
  subject: string;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  trustScore: number;
  submittedAt: string;
  attemptId: string;
}

export function CertificateModal({
  open,
  onClose,
  studentName,
  examTitle,
  subject,
  score,
  totalMarks,
  percentage,
  passed,
  trustScore,
  submittedAt,
  attemptId,
}: CertificateModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm print:static print:bg-white print:p-0">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <div className="no-print mb-4 flex items-center justify-between">
          <b className="text-sm text-slate-600">Official ExamGuard Scorecard & Certificate</b>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <Printer size={14} /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="print-area relative overflow-hidden rounded-2xl border-4 border-[#111d42] bg-gradient-to-br from-white via-indigo-50/30 to-white p-10 text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-[#111d42] text-indigo-300 shadow-lg">
            <Award size={32} />
          </div>

          <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-indigo-600">
            ExamGuard Assessment Systems
          </div>
          <h2 className="mt-2 text-3xl font-extrabold text-[#111d42]">
            {passed ? "Certificate of Achievement" : "Official Assessment Scorecard"}
          </h2>

          <p className="mt-5 text-sm text-slate-500">This certifies that</p>
          <div className="mt-1 text-3xl font-extrabold text-indigo-700">{studentName}</div>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-slate-600">
            has {passed ? "successfully completed and passed" : "completed"} the proctored
            examination <b className="text-slate-900">{examTitle}</b> in{" "}
            <b className="text-slate-900">{subject}</b>.
          </p>

          <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Score</div>
              <div className="mt-1 text-2xl font-extrabold text-[#111d42]">
                {score}/{totalMarks}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Percentage</div>
              <div className="mt-1 text-2xl font-extrabold text-indigo-600">{percentage}%</div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Trust Score</div>
              <div className="mt-1 inline-flex items-center gap-1 text-2xl font-extrabold text-emerald-600">
                <ShieldCheck size={18} /> {trustScore}%
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between border-t border-slate-200 pt-5 text-xs text-slate-500">
            <span>Issued on {new Date(submittedAt).toLocaleDateString()}</span>
            <span className="font-mono">Verification ID: {attemptId.slice(-10).toUpperCase()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
