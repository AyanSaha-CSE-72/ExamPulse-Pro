import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import type { Exam, Institute, OMRScanResult, Student } from '../types/exam';
import { gradeFromPercent, markingForSet } from '../utils/helpers';
import type { SetCode } from '../types/omr';
import { Button } from './ui';

interface ResultCardProps {
  exam: Exam;
  institute: Institute;
  result: OMRScanResult;
  student?: Student;
  footer?: React.ReactNode;
}

export const ResultCard: React.FC<ResultCardProps> = ({ exam, institute, result: r, student: s, footer }) => {
  const name = s?.name || 'Unlinked roll';
  const grade = gradeFromPercent(r.percent);
  const rule = exam.setMarking && r.set ? markingForSet(exam, r.set as SetCode) : exam.marking;
  return (
    <div className="rc-card bg-white border border-slate-300 overflow-hidden text-[11px] leading-snug h-full flex flex-col">
      <div className="bg-[#046a38] text-white px-4 py-2.5 flex items-center justify-between">
        <div>
          <div className="font-extrabold text-[13px] uppercase tracking-tight">{institute.name}</div>
          <div className="text-[10px] opacity-90">EIIN {institute.eiin || '—'} · Result Card</div>
        </div>
        <div className="text-right">
          <div className="font-black text-[13px]">{exam.mode === 'Admission' ? 'ADMISSION TEST' : 'ACADEMIC EXAM'}</div>
          <div className="text-[10px] opacity-90">{exam.subjectName}</div>
        </div>
      </div>
      <div className="px-4 py-3 flex-1">
        <div className="font-bold text-slate-900 text-[12px]">{exam.name}</div>
        <div className="text-slate-500 text-[10px] mb-2">
          Held on {new Date(exam.examDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })} · {r.set ? `Set ${'ABCD'.indexOf(r.set) + 1}` : 'Set —'} · +{rule.marksPerCorrect} / −{rule.negativePerWrong}
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 border-y border-slate-200 py-2">
          <div>
            <span className="text-slate-500">Student name</span> <div className="font-bold text-slate-900 text-[12px]">{name}</div>
          </div>
          <div>
            <span className="text-slate-500">Roll number</span> <div className="font-mono font-bold text-slate-900 text-[12px]">{r.roll || '—'}</div>
          </div>
          <div>
            <span className="text-slate-500">Class / batch</span> <div className="font-semibold text-slate-800">{s?.className || '—'}</div>
          </div>
          <div>
            <span className="text-slate-500">Guardian phone</span> <div className="font-mono font-semibold text-slate-800">{s?.guardianPhone || '—'}</div>
          </div>
        </div>
        <table className="w-full mt-2 border border-slate-200 text-[11px]">
          <thead>
            <tr className="bg-slate-50 text-slate-600">
              <th className="border-b border-slate-200 px-2 py-1 text-left font-bold">Correct</th>
              <th className="border-b border-slate-200 px-2 py-1 text-left font-bold">Wrong</th>
              <th className="border-b border-slate-200 px-2 py-1 text-left font-bold">Skipped</th>
              <th className="border-b border-slate-200 px-2 py-1 text-left font-bold">Double</th>
              <th className="border-b border-slate-200 px-2 py-1 text-left font-bold">Score</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-2 py-1 text-emerald-700 font-bold">{r.correct}</td>
              <td className="px-2 py-1 text-rose-700 font-bold">{r.wrong}</td>
              <td className="px-2 py-1 text-amber-700 font-bold">{r.blank}</td>
              <td className="px-2 py-1 text-orange-700 font-bold">{r.double}</td>
              <td className="px-2 py-1 font-black text-slate-900">{r.score} / {r.maxScore}</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-slate-200 py-1.5">
            <div className="text-[10px] text-slate-500">Percentage</div>
            <div className="font-black text-slate-900 text-[13px]">{r.percent}%</div>
          </div>
          <div className="rounded-lg border border-slate-200 py-1.5">
            <div className="text-[10px] text-slate-500">GPA</div>
            <div className="font-black text-slate-900 text-[13px]">{r.gpa.toFixed(2)} ({grade})</div>
          </div>
          <div className="rounded-lg border border-slate-200 py-1.5">
            <div className="text-[10px] text-slate-500">Merit position</div>
            <div className="font-black text-slate-900 text-[13px]">#{r.meritPosition ?? '—'}</div>
          </div>
        </div>
        <div className="mt-4 flex justify-between text-[10px] text-slate-500">
          <div className="border-t border-slate-400 pt-1 w-28 text-center">Guardian's signature</div>
          <div className="border-t border-slate-400 pt-1 w-28 text-center">Class teacher</div>
          <div className="border-t border-slate-400 pt-1 w-28 text-center">Controller of examinations</div>
        </div>
        {footer && <div className="mt-3 no-print">{footer}</div>}
      </div>
    </div>
  );
};

interface ResultCardsPrintProps {
  exam: Exam;
  institute: Institute;
  results: OMRScanResult[];
  students: Student[];
  onClose: () => void;
}

export const ResultCardsPrint: React.FC<ResultCardsPrintProps> = ({ exam, institute, results, students, onClose }) => {
  const byRoll = new Map(students.map((s) => [s.roll, s]));
  return createPortal(
    <div id="result-cards-print-area" className="print-modal fixed inset-0 z-[70] overflow-y-auto bg-slate-200/90 p-4 sm:p-6">
      <div className="no-print max-w-6xl mx-auto mb-4 flex items-center justify-between bg-white rounded-2xl border border-slate-200 shadow-sm px-4 py-3">
        <div>
          <div className="text-sm font-bold text-slate-900">Result cards – print view ({results.length})</div>
          <div className="text-xs text-slate-500">Two cards per A4 row. Choose “Save as PDF” in the print dialog.</div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={onClose} icon={<X className="w-3.5 h-3.5" />}>
            Close
          </Button>
          <Button onClick={() => window.print()} icon={<Printer className="w-4 h-4" />}>
            Print / Save as PDF
          </Button>
        </div>
      </div>
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 rc-grid">
        {results.map((r) => (
          <ResultCard key={r.id} exam={exam} institute={institute} result={r} student={byRoll.get(r.roll || '')} />
        ))}
      </div>
    </div>,
    document.body,
  );
};
