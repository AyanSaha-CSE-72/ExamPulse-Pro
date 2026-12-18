import React, { useState } from 'react';
import {
  Printer,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Maximize2,
  HelpCircle,
  FileCheck,
  Award,
  Hash,
  Grid,
  CheckCircle2,
  Calendar,
  Building2,
  School,
  FileSpreadsheet,
} from 'lucide-react';
import { OMRConfig, QuestionCount, SetCode } from '../types/omr';
import { OMRSheet } from './OMRSheet';
import { EXAM_PRESETS, DEFAULT_OMR_CONFIG } from '../utils/presets';

interface OMRGeneratorTabProps {
  config: OMRConfig;
  onChangeConfig: (newConfig: OMRConfig) => void;
}

export const OMRGeneratorTab: React.FC<OMRGeneratorTabProps> = ({
  config,
  onChangeConfig,
}) => {
  // Zoom level for A4 paper preview (0.5 to 1.1)
  const [zoomLevel, setZoomLevel] = useState<number>(0.72);
  const [activeAccordion, setActiveAccordion] = useState<
    'institute' | 'mcq' | 'grids' | 'scanner' | 'presets'
  >('institute');

  // Interactive filling state for testing or answer key generation
  const [sheetMode, setSheetMode] = useState<'blank' | 'interactive'>('blank');
  const [filledAnswers, setFilledAnswers] = useState<Record<number, string>>({});
  const [rollDigits, setRollDigits] = useState<string[]>(['1', '0', '4', '8', '2', '9']);
  const [selectedSet, setSelectedSet] = useState<string>('A');
  const [candidateName, setCandidateName] = useState<string>('ALEXANDER MORGAN');
  const [showPrintHint, setShowPrintHint] = useState<boolean>(false);

  // Update a field in config
  const updateField = <K extends keyof OMRConfig>(field: K, value: OMRConfig[K]) => {
    onChangeConfig({
      ...config,
      [field]: value,
    });
  };

  // Trigger Print / Save as PDF
  const handlePrint = () => {
    // Show brief guidance toast then open print dialog
    window.print();
  };

  // Load a preset
  const handleApplyPreset = (presetId: string) => {
    const found = EXAM_PRESETS.find((p) => p.id === presetId);
    if (found) {
      onChangeConfig({
        ...config,
        ...found.config,
      });
    }
  };

  // Handle bubble click in interactive mode
  const handleAnswerChange = (qNum: number, opt: string) => {
    setFilledAnswers((prev) => ({
      ...prev,
      [qNum]: opt,
    }));
  };

  // Handle roll number digit change
  const handleRollChange = (colIdx: number, digit: string) => {
    const next = [...rollDigits];
    next[colIdx] = digit;
    setRollDigits(next);
  };

  // Fill random sample answers
  const handleFillRandom = () => {
    const opts = ['A', 'B', 'C', 'D'];
    const randoms: Record<number, string> = {};
    for (let i = 1; i <= config.questionCount; i++) {
      randoms[i] = opts[Math.floor(Math.random() * opts.length)];
    }
    setFilledAnswers(randoms);
    setSheetMode('interactive');
  };

  const handleClearSheet = () => {
    setFilledAnswers({});
    setRollDigits(['', '', '', '', '', '']);
    setCandidateName('');
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Header Bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center p-2 rounded-xl bg-indigo-50 text-indigo-600 font-semibold text-xs border border-indigo-100">
              <FileSpreadsheet className="w-4 h-4 mr-1.5" />
              Interactive Builder
            </span>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
              A4 ISO 210 × 297 mm
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900 mt-1">
            OMR Sheet Customizer & A4 PDF Generator
          </h2>
          <p className="text-sm text-slate-500">
            Configure layout, optical alignment markers, 6-digit roll number, and MCQs. Prints cleanly with zero margin overflow.
          </p>
        </div>

        {/* Primary Action Button: Print / Save as A4 PDF */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowPrintHint(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            title="A4 Print Settings & Calibration Guide"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Print Settings Guide
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm shadow-md shadow-indigo-200 transition-all hover:scale-[1.02]"
            id="print-btn"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save as A4 PDF</span>
          </button>
        </div>
      </div>

      {/* Print Settings Modal Hint */}
      {showPrintHint && (
        <div className="no-print fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-indigo-600 font-bold">
                <Printer className="w-5 h-5" />
                <h3 className="text-slate-900 font-bold text-lg">
                  Optimal A4 Print / PDF Settings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintHint(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-600">
              <p className="font-medium text-slate-800">
                In the browser Print Dialog (<kbd className="bg-slate-100 px-1.5 py-0.5 rounded border text-xs">Ctrl + P</kbd> / <kbd className="bg-slate-100 px-1.5 py-0.5 rounded border text-xs">Cmd + P</kbd>), ensure the following:
              </p>
              <ul className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Destination:</strong> "Save as PDF" or your physical Laser/Inkjet printer</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Paper Size:</strong> A4 (210 × 297 mm)</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Margins:</strong> Select <em>None</em> (or Default)</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Background Graphics:</strong> Must be <strong>Checked</strong> (so alignment marks & bubbles render crisply)</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Headers and Footers:</strong> Uncheck to eliminate browser URL / timestamp stamps</span>
                </li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPrintHint(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrintHint(false);
                  handlePrint();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                Proceed to Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Controls Panel (Left) & A4 Live Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ================= LEFT CONTROLS PANEL ================= */}
        <div className="no-print lg:col-span-5 space-y-4">
          
          {/* Quick Presets Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                1-Click Exam Presets
              </span>
              <span className="text-[11px] text-slate-400">Quick Config</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {EXAM_PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => handleApplyPreset(p.id)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-all ${
                    config.questionCount === p.questionCount && config.examType === p.category
                      ? 'border-indigo-500 bg-indigo-50/60 text-indigo-950 font-medium'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs truncate">{p.questionCount} Questions</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded font-semibold ${
                        p.category === 'Admission'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {p.category}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-500 line-clamp-1">{p.title}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Accordion 1: Institute & Exam Metadata */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveAccordion(activeAccordion === 'institute' ? 'mcq' : 'institute')}
              className="w-full px-4 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-left font-bold text-slate-800 text-sm"
            >
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>1. Institute Name, Exam Title & Exam Type</span>
              </div>
              <span className="text-xs text-slate-400">
                {activeAccordion === 'institute' ? '− Collapse' : '+ Expand'}
              </span>
            </button>

            {activeAccordion === 'institute' && (
              <div className="p-4 space-y-3.5">
                {/* Exam Type Toggle: Academic vs Admission */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Exam Type (Academic vs Admission)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateField('examType', 'Academic')}
                      className={`py-2 px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                        config.examType === 'Academic'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <School className="w-4 h-4" />
                      Academic Examination
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField('examType', 'Admission')}
                      className={`py-2 px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                        config.examType === 'Admission'
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Award className="w-4 h-4" />
                      Admission / Entrance
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {config.examType === 'Academic'
                      ? 'Tailored for term finals, midterms, semester tests, and internal grading.'
                      : 'Tailored for competitive entrance tests, scholarships, and admission screenings with Set Code tracking.'}
                  </p>
                </div>

                {/* Institute Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Institute / University Name
                  </label>
                  <input
                    type="text"
                    value={config.instituteName}
                    onChange={(e) => updateField('instituteName', e.target.value)}
                    placeholder="e.g. NATIONAL INSTITUTE OF ADVANCED STUDIES"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                  />
                </div>

                {/* Institute Subtitle */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Department / Subtitle / Subtext
                  </label>
                  <input
                    type="text"
                    value={config.instituteSubtext}
                    onChange={(e) => updateField('instituteSubtext', e.target.value)}
                    placeholder="e.g. Office of Controller of Examinations"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                {/* Exam Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Exam Title
                  </label>
                  <input
                    type="text"
                    value={config.examTitle}
                    onChange={(e) => updateField('examTitle', e.target.value)}
                    placeholder="e.g. ALL INDIA ENTRANCE EXAMINATION - 2026"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-bold"
                  />
                </div>

                {/* Exam Subtitle / Subject */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Subject / Paper
                    </label>
                    <input
                      type="text"
                      value={config.subjectName}
                      onChange={(e) => updateField('subjectName', e.target.value)}
                      placeholder="e.g. Applied Physics & Math"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Subject Code
                    </label>
                    <input
                      type="text"
                      value={config.subjectCode}
                      onChange={(e) => updateField('subjectCode', e.target.value)}
                      placeholder="e.g. PHM-101"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                {/* Exam Date & Duration */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      Exam Date
                    </label>
                    <input
                      type="date"
                      value={config.examDate}
                      onChange={(e) => updateField('examDate', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Duration (Mins)
                    </label>
                    <input
                      type="number"
                      value={config.durationMinutes}
                      onChange={(e) => updateField('durationMinutes', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Max Marks
                    </label>
                    <input
                      type="number"
                      value={config.maxMarks}
                      onChange={(e) => updateField('maxMarks', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Marking Scheme Note */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Marking Scheme Summary
                  </label>
                  <input
                    type="text"
                    value={config.negativeMarking}
                    onChange={(e) => updateField('negativeMarking', e.target.value)}
                    placeholder="e.g. +4 for Correct, -1 for Incorrect"
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Accordion 2: Number of MCQs (20, 40, 50, 100) & A4 Layout */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveAccordion(activeAccordion === 'mcq' ? 'grids' : 'mcq')}
              className="w-full px-4 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-left font-bold text-slate-800 text-sm"
            >
              <div className="flex items-center gap-2">
                <Grid className="w-4 h-4 text-indigo-600" />
                <span>2. Number of MCQs (20, 40, 50, 100 questions)</span>
              </div>
              <span className="text-xs text-slate-400">
                {activeAccordion === 'mcq' ? '− Collapse' : '+ Expand'}
              </span>
            </button>

            {activeAccordion === 'mcq' && (
              <div className="p-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Select Question Count (Clean Multi-Column A4 Layout)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[...new Set<QuestionCount>([20, 40, 50, 100, config.questionCount])].sort((a, b) => a - b).map((count) => {
                      const isSelected = config.questionCount === count;
                      const cols = count === 100 ? '4 Cols × 25' : `2 Cols × ${count / 2}`;
                      return (
                        <button
                          type="button"
                          key={`count-${count}`}
                          onClick={() => updateField('questionCount', count)}
                          className={`flex-1 min-w-[64px] p-2.5 rounded-xl border text-center transition-all ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm font-bold'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-lg font-black">{count}</div>
                          <div className="text-[9.5px] font-semibold opacity-90 uppercase">MCQs</div>
                          <div className={`text-[8.5px] mt-0.5 ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                            {cols}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Options per Question (A-D vs A-E) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Options Per Question
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateField('optionsCount', 4)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                        config.optionsCount === 4
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>4 Options: [A] [B] [C] [D]</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateField('optionsCount', 5)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                        config.optionsCount === 5
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>5 Options: [A] [B] [C] [D] [E]</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 text-[11.5px] text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-950">
                    <FileCheck className="w-3.5 h-3.5 text-amber-700" />
                    Multi-Column Layout Geometry:
                  </div>
                  <p>
                    • <strong>100 MCQs:</strong> 4 balanced columns (Q1-25, Q26-50, Q51-75, Q76-100) with visual dividers every 5 questions.<br />
                    • <strong>50 MCQs:</strong> 2 spacious columns (Q1-25, Q26-50).<br />
                    • <strong>40 MCQs:</strong> 2 columns (Q1-20, Q21-40).<br />
                    • <strong>20 MCQs:</strong> 2 compact columns (Q1-10, Q11-20).
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Accordion 3: 6-Digit Roll Number Grid & Set Code */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveAccordion(activeAccordion === 'grids' ? 'scanner' : 'grids')}
              className="w-full px-4 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-left font-bold text-slate-800 text-sm"
            >
              <div className="flex items-center gap-2">
                <Hash className="w-4 h-4 text-indigo-600" />
                <span>3. 6-Digit Roll Number Grid & Set Code (A, B, C, D)</span>
              </div>
              <span className="text-xs text-slate-400">
                {activeAccordion === 'grids' ? '− Collapse' : '+ Expand'}
              </span>
            </button>

            {activeAccordion === 'grids' && (
              <div className="p-4 space-y-3.5">
                {/* 6-digit Roll Number Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      6-Digit Roll Number Bubble Matrix
                    </div>
                    <p className="text-[11px] text-slate-500">
                      6 write-in boxes with vertical 0-9 bubbles for optical reader recognition
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showRollNumberGrid}
                    onChange={(e) => updateField('showRollNumberGrid', e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                </div>

                {/* Set Code A, B, C, D Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      Set Code Bubbles (A, B, C, D)
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Question Booklet Set identifier to prevent cheating and support multiple paper sets
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showSetCodeGrid}
                    onChange={(e) => updateField('showSetCodeGrid', e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                </div>

                {/* Candidate Name Box Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      Candidate Name Box (32 Letter Grid)
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Boxes for student to handwrite their full name in capital letters
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showCandidateNameBox}
                    onChange={(e) => updateField('showCandidateNameBox', e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                </div>

                {/* Available Sets */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Booklet Sets
                  </label>
                  <div className="flex items-center gap-2">
                    {(['A', 'B', 'C', 'D'] as SetCode[]).map((st) => (
                      <span
                        key={st}
                        className="px-2.5 py-1 bg-slate-100 rounded-lg text-xs font-mono font-bold text-slate-800 border border-slate-200"
                      >
                        Set {st}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Accordion 4: Optical Scanning Alignment & Corner Markers */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveAccordion(activeAccordion === 'scanner' ? 'institute' : 'scanner')}
              className="w-full px-4 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-left font-bold text-slate-800 text-sm"
            >
              <div className="flex items-center gap-2">
                <Maximize2 className="w-4 h-4 text-indigo-600" />
                <span>4. Corner Alignment Markers & Optical Tracking</span>
              </div>
              <span className="text-xs text-slate-400">
                {activeAccordion === 'scanner' ? '− Collapse' : '+ Expand'}
              </span>
            </button>

            {activeAccordion === 'scanner' && (
              <div className="p-4 space-y-3.5">
                {/* 4 Corner Alignment Markers */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-emerald-200 bg-emerald-50/40">
                  <div>
                    <div className="text-xs font-bold text-emerald-950 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      4 Solid Black Corner Markers
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      Crucial optical registration blocks at (TL, TR, BL, BR) for scanner deskewing & precision alignment.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showCornerMarkers}
                    onChange={(e) => updateField('showCornerMarkers', e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                  />
                </div>

                {/* Timing Tracks */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      Side Margin Timing Tracks
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Black optical pulse bars along sheet margins for hardware OMR sensors
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showTimingTracks}
                    onChange={(e) => updateField('showTimingTracks', e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                </div>

                {/* Barcode & Security Ref */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      Security Barcode & Sheet Hash ID
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Unique barcode for automated batch evaluation and candidate verification
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showBarcode}
                    onChange={(e) => updateField('showBarcode', e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                </div>

                {/* Custom Sheet ID */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Form Reference ID
                  </label>
                  <input
                    type="text"
                    value={config.customSheetId}
                    onChange={(e) => updateField('customSheetId', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-mono"
                  />
                </div>

                {/* Instructions & Signatures toggles */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showInstructions}
                      onChange={(e) => updateField('showInstructions', e.target.checked)}
                      className="w-3.5 h-3.5 text-indigo-600 rounded"
                    />
                    <span>Instructions Box</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showSignatures}
                      onChange={(e) => updateField('showSignatures', e.target.checked)}
                      className="w-3.5 h-3.5 text-indigo-600 rounded"
                    />
                    <span>Signatures Block</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Reset All to Defaults */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => onChangeConfig(DEFAULT_OMR_CONFIG)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Config to Default
            </button>

            <span className="text-[11px] text-slate-400 font-mono">
              OMR Engine v2.4 (Scanner Ready)
            </span>
          </div>
        </div>

        {/* ================= RIGHT LIVE A4 PREVIEW PANEL ================= */}
        <div className="lg:col-span-7 flex flex-col items-center">
          
          {/* Live Preview Toolbar */}
          <div className="no-print w-full bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3 mb-4 flex items-center justify-between flex-wrap gap-2 text-xs">
            
            {/* Sheet Mode: Blank Student Sheet vs Interactive Test Sheet */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSheetMode('blank')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  sheetMode === 'blank'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Blank Exam Sheet
              </button>
              <button
                type="button"
                onClick={() => setSheetMode('interactive')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                  sheetMode === 'interactive'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                Interactive / Key Mode
              </button>
            </div>

            {/* Interactive Actions (when interactive mode is on) */}
            {sheetMode === 'interactive' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleFillRandom}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition"
                  title="Generate a sample filled answer key"
                >
                  Fill Sample Key
                </button>
                <button
                  type="button"
                  onClick={handleClearSheet}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-lg transition"
                >
                  Clear Bubbles
                </button>
              </div>
            )}

            {/* Zoom Controls */}
            <div className="flex items-center gap-1 text-slate-600">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.45, z - 0.08))}
                className="p-1.5 hover:bg-slate-100 rounded-lg"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono font-semibold w-12 text-center text-[11px]">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(1.05, z + 0.08))}
                className="p-1.5 hover:bg-slate-100 rounded-lg"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel(0.72)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-[11px] font-medium"
                title="Reset Fit"
              >
                Fit
              </button>
            </div>

            {/* Quick Print Shortcut Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white font-bold transition shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4</span>
            </button>
          </div>

          {/* Interactive Mode Hint */}
          {sheetMode === 'interactive' && (
            <div className="no-print w-full bg-indigo-50/80 border border-indigo-200 rounded-xl p-2.5 mb-3 text-xs text-indigo-900 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
                <span>
                  <strong>Interactive Mode Active:</strong> Click any circle to darken/undarken answers, roll number digits, or Set code.
                </span>
              </div>
              <span className="text-[11px] font-mono text-indigo-700">
                Attempted: {Object.values(filledAnswers).filter(Boolean).length} / {config.questionCount}
              </span>
            </div>
          )}

          {/* ================= A4 PAPER VIEWPORT CONTAINER ================= */}
          <div className="print-wrapper w-full overflow-x-auto overflow-y-visible flex justify-center py-2 select-none">
            <div
              className="transition-transform origin-top duration-150"
              style={{
                transform: `scale(${zoomLevel})`,
                marginBottom: `calc((297mm * ${zoomLevel} - 297mm) + 20px)`,
              }}
            >
              <OMRSheet
                config={config}
                interactive={sheetMode === 'interactive'}
                filledAnswers={sheetMode === 'interactive' ? filledAnswers : {}}
                onAnswerChange={handleAnswerChange}
                rollNumberDigits={sheetMode === 'interactive' ? rollDigits : ['', '', '', '', '', '']}
                onRollNumberChange={handleRollChange}
                selectedSet={selectedSet}
                onSetChange={setSelectedSet}
                candidateName={sheetMode === 'interactive' ? candidateName : ''}
              />
            </div>
          </div>

          {/* Subtle Bottom A4 Indicator */}
          <div className="no-print mt-2 flex items-center gap-4 text-xs text-slate-400">
            <span>A4 Document Dimensions: 210mm × 297mm</span>
            <span>•</span>
            <span>High-Contrast Optical Scanning Optimized</span>
            <span>•</span>
            <span>Single Page Constraint Enforced</span>
          </div>

        </div>

      </div>
    </div>
  );
};
