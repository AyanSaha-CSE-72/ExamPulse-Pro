import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Upload,
  Camera,
  ScanLine,
  Smartphone,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Layers,
  UserPlus,
  Hash,
  Boxes,
  XCircle,
  MinusCircle,
  Filter,
  Save,
  Users,
} from 'lucide-react';
import type { BubbleRead, OMRScanResult, SetCode } from '../types/exam';
import { useAppData } from '../services/AppDataProvider';
import { evaluateLayout, gradeSheet, loadImageFromFile, processOmrImage, WARP_W, WARP_H, type EngineLog, type EngineOutput, type Evaluation, type ImageSource } from '../services/omrEngine';
import { generateSampleMarks, renderSampleSheet } from '../services/sampleSheet';
import { WebcamCaptureModal } from './WebcamCaptureModal';
import { Badge, Button, Card, EmptyState, Field, Segmented, inputClass } from './ui';
import { SET_LABELS, gpaFromPercent, keyCompleteness, markingForSet, nowIso, uid } from '../utils/helpers';
import { cn } from '../utils/cn';

type Source = 'upload' | 'webcam' | 'sample' | null;
type BreakdownKind = 'correct' | 'wrong' | 'skipped' | 'double' | 'nokey';

interface BreakdownLine {
  q: number;
  kind: BreakdownKind;
  answer: string | null;
  key: string | null;
  marks: number;
}

interface StudentForm {
  set: SetCode;
  roll: string;
  name: string;
}

const SETS: SetCode[] = ['A', 'B', 'C', 'D'];

const OVERLAY_COLORS = {
  corner: '#2563eb',
  correct: '#16a34a',
  wrong: '#dc2626',
  blank: '#eab308',
  double: '#f97316',
  invalid: '#94a3b8',
  roll: '#0ea5e9',
  idle: 'rgba(148,163,184,0.55)',
};

const KIND_META: Record<BreakdownKind, { label: string; chip: string; icon: ReactNode }> = {
  correct: { label: 'Correct', chip: 'text-emerald-700 bg-emerald-50 border-emerald-200', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  wrong: { label: 'Wrong', chip: 'text-rose-700 bg-rose-50 border-rose-200', icon: <XCircle className="w-3.5 h-3.5" /> },
  skipped: { label: 'Skipped', chip: 'text-amber-700 bg-amber-50 border-amber-200', icon: <MinusCircle className="w-3.5 h-3.5" /> },
  double: { label: 'Double-marked', chip: 'text-orange-700 bg-orange-50 border-orange-200', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  nokey: { label: 'No key saved', chip: 'text-slate-600 bg-slate-100 border-slate-200', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
};

export const OMRScannerTab: React.FC = () => {
  const { activeExam: exam, db, institute, saveResult, importStudents, toast } = useAppData();
  const [form, setForm] = useState<StudentForm>({ set: 'A', roll: '', name: '' });
  const [source, setSource] = useState<Source>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<EngineLog[]>([]);
  const [output, setOutput] = useState<EngineOutput | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [result, setResult] = useState<OMRScanResult | null>(null);
  const [fillThreshold, setFillThreshold] = useState(0.45);
  const [filter, setFilter] = useState<BreakdownKind | 'all'>('all');
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sampleIndexRef = useRef(0);

  const key = useMemo(() => exam?.answerKeys[form.set] ?? {}, [exam, form.set]);
  const rule = useMemo(() => (exam ? markingForSet(exam, form.set) : { marksPerCorrect: 1, negativePerWrong: 0 }), [exam, form.set]);
  const student = useMemo(() => db.students.find((s) => s.roll === result?.roll), [db.students, result?.roll]);

  const ensureStudent = useCallback(
    async (roll: string, name: string): Promise<void> => {
      const existing = db.students.find((s) => s.roll === roll);
      const clean = name.trim();
      if (!existing) {
        await importStudents([{ id: uid('stu'), instituteId: institute.id, roll, name: clean || `Roll ${roll}`, className: '', guardianPhone: '', createdAt: nowIso() }]);
      } else if (clean && existing.name !== clean) {
        await importStudents([{ ...existing, name: clean }]);
      }
    },
    [db.students, institute.id, importStudents],
  );

  const buildResult = useCallback(
    (out: EngineOutput, ev: Evaluation, snapshot: StudentForm): OMRScanResult => {
      const qCount = exam?.questionCount ?? (out.grid ? out.grid.blocks * out.grid.rows : ev.questions.length);
      const setUsed = snapshot.set;
      const setRule = exam ? markingForSet(exam, setUsed) : { marksPerCorrect: 1, negativePerWrong: 0 };
      const grade = gradeSheet(ev.questions, exam?.answerKeys[setUsed] ?? {}, setRule, qCount);
      const percent = Math.round(grade.percent * 100) / 100;
      const enteredRoll = snapshot.roll.trim();
      const roll = enteredRoll || ev.roll?.value || null;
      const warnings = [...out.warnings];
      if (ev.roll?.value && enteredRoll && ev.roll.value !== enteredRoll) warnings.push(`Sheet roll ${ev.roll.value} differs from the entered roll – entered roll ${enteredRoll} is used.`);
      if (ev.set.value && ev.set.value !== setUsed) warnings.push(`Sheet set bubble reads ${SET_LABELS[ev.set.value]} but you selected ${SET_LABELS[setUsed]} – graded against your selection.`);
      if (exam) {
        const k = keyCompleteness(exam.answerKeys[setUsed] ?? {}, qCount);
        if (k < qCount) warnings.push(`Saved key for ${SET_LABELS[setUsed]} is incomplete (${k}/${qCount}) – questions without a key were not scored.`);
      } else warnings.push('No active exam – bubble counts only, no score computed.');
      const existing = db.omr_results.find((r) => r.examId === exam?.id && r.roll === roll);
      return {
        id: existing?.id ?? uid('scan'),
        examId: exam?.id ?? null,
        roll,
        set: exam ? setUsed : (ev.set.value ?? null),
        answers: grade.answers,
        bubbleReads: ev.questions,
        correct: grade.correct,
        wrong: grade.wrong,
        blank: grade.blank,
        double: grade.double,
        score: grade.score,
        maxScore: grade.maxScore,
        percent,
        gpa: gpaFromPercent(percent),
        meritPosition: null,
        cornerMarkersDetected: out.cornersDetected,
        skewDeg: out.skewDeg,
        otsuThreshold: out.otsu,
        fillThreshold,
        bubblesDetected: out.bubbleCount,
        gridBlocks: out.grid?.blocks ?? 0,
        gridRows: out.grid?.rows ?? 0,
        warnings,
        scannedAt: nowIso(),
      };
    },
    [exam, db.omr_results, fillThreshold],
  );

  const runScan = useCallback(
    async (img: ImageSource, srcLabel: string, src: Source, snapshot: StudentForm) => {
      setBusy(true);
      setError(null);
      setLog([]);
      setOutput(null);
      setEvaluation(null);
      setResult(null);
      setLabel(srcLabel);
      setSource(src);
      await new Promise((r) => setTimeout(r, 30));
      try {
        const out = await processOmrImage(img, { fillThreshold, optionsCount: exam?.optionsCount });
        setOutput(out);
        setLog(out.log);
        setEvaluation(out.evaluation);
        const res = buildResult(out, out.evaluation, snapshot);
        setResult(res);
        if (res.roll) {
          await ensureStudent(res.roll, snapshot.name);
          await saveResult(res);
        } else {
          toast('Sheet read, but no roll number could be resolved – enter the roll number and rescan to add it to the merit list.', 'error');
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [buildResult, ensureStudent, exam?.optionsCount, fillThreshold, saveResult, toast],
  );

  const handleFile = async (file: File): Promise<void> => {
    if (!/^image\/(jpeg|png|webp|bmp)$/.test(file.type)) {
      toast('Please choose a JPG or PNG photo.', 'error');
      return;
    }
    try {
      const img = await loadImageFromFile(file);
      await runScan(img, file.name, 'upload', { ...form });
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const simulatePhoneScan = async (): Promise<void> => {
    if (!exam) {
      toast('Create and activate an exam in Answer Key Setup first so the scan can be graded against its key.', 'error');
      return;
    }
    const idx = sampleIndexRef.current++;
    const roster = db.students;
    const roll = form.roll.trim() || roster[idx % Math.max(1, roster.length)]?.roll || String(100901 + idx);
    const name = form.name.trim() || roster.find((s) => s.roll === roll)?.name || '';
    const marks = generateSampleMarks(exam.answerKeys[form.set] ?? {}, exam.questionCount, exam.optionsCount, 1000 + idx * 17 + form.set.charCodeAt(0));
    const canvas = renderSampleSheet({
      questionCount: exam.questionCount,
      optionsCount: exam.optionsCount,
      roll,
      set: form.set,
      marks,
      instituteName: institute.name,
      examTitle: exam.name,
      examDate: exam.examDate,
      subjectName: exam.subjectName,
      mode: exam.mode,
      studentName: name,
      rotationDeg: (idx % 2 === 0 ? 1 : -1) * (1.2 + (idx % 3) * 0.6),
      seed: 7 + idx,
      phoneLike: true,
    });
    await runScan(canvas, `Simulated phone scan – ${name || `Roll ${roll}`} · ${SET_LABELS[form.set]}`, 'sample', { ...form, roll, name });
  };

  const loadBatch = async (): Promise<void> => {
    if (!exam) {
      toast('Create and activate an exam first.', 'error');
      return;
    }
    const roster = db.students.length ? db.students : [{ roll: '100901', name: 'Sample Student' }];
    const count = Math.min(6, roster.length);
    for (let i = 0; i < count; i++) {
      const s = roster[i];
      const set = SETS[i % 4];
      setBatchText(`Scanning sheet ${i + 1} of ${count} (${s.name})…`);
      const marks = generateSampleMarks(exam.answerKeys[set] ?? {}, exam.questionCount, exam.optionsCount, 500 + i * 23);
      const canvas = renderSampleSheet({
        questionCount: exam.questionCount,
        optionsCount: exam.optionsCount,
        roll: s.roll,
        set,
        marks,
        instituteName: institute.name,
        examTitle: exam.name,
        examDate: exam.examDate,
        subjectName: exam.subjectName,
        mode: exam.mode,
        studentName: s.name,
        rotationDeg: (i % 2 === 0 ? 1 : -1) * (0.8 + i * 0.25),
        seed: 11 + i,
        phoneLike: i % 2 === 1,
      });
      await runScan(canvas, `Sample sheet – ${s.name} · ${SET_LABELS[set]}`, 'sample', { set, roll: s.roll, name: s.name });
      await new Promise((r) => setTimeout(r, 80));
    }
    setBatchText('');
    toast(`${count} sample sheets graded and pushed to the Merit List & Result Cards.`, 'success');
  };

  // Re-grade instantly when the selected set or sensitivity changes (no re-scan needed)
  useEffect(() => {
    if (!output) return;
    const ev = fillThreshold === output.fillThreshold ? output.evaluation : evaluateLayout(output.bubbles, fillThreshold, exam?.optionsCount);
    const res = buildResult(output, ev, form);
    setEvaluation(ev);
    setResult(res);
    const timer = setTimeout(() => {
      if (res.roll) void saveResult(res);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.set, fillThreshold]);

  // Draw the grading overlay
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !output || !evaluation) return;
    canvas.width = WARP_W;
    canvas.height = WARP_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(output.warpCanvas, 0, 0);
    const statusByQuestion = new Map<number, BubbleRead>();
    evaluation.questions.forEach((q) => statusByQuestion.set(q.question, q));
    ctx.lineWidth = 5;
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    evaluation.overlay.forEach((m) => {
      let color = OVERLAY_COLORS.idle;
      let width = 2;
      if (m.group === 'corner') {
        color = OVERLAY_COLORS.corner;
        width = 6;
      } else if (m.group === 'roll' || m.group === 'set') {
        color = OVERLAY_COLORS.roll;
        width = 6;
      } else if (m.group === 'question') {
        const read = statusByQuestion.get(m.question as number);
        if (read?.status === 'blank') {
          color = OVERLAY_COLORS.blank;
          width = 4;
        } else if (read?.status === 'double') {
          color = m.marked ? OVERLAY_COLORS.double : OVERLAY_COLORS.idle;
          width = m.marked ? 5 : 2;
        } else if (read?.status === 'invalid') {
          color = OVERLAY_COLORS.invalid;
          width = 3;
        } else if (m.marked) {
          color = key[m.question as number] === m.letter ? OVERLAY_COLORS.correct : OVERLAY_COLORS.wrong;
          width = 6;
        }
      }
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      if (m.group === 'corner') {
        ctx.fillStyle = OVERLAY_COLORS.corner;
        ctx.fillText('+', m.x, m.y + 9);
      }
    });
  }, [output, evaluation, key]);

  const breakdown = useMemo<BreakdownLine[]>(() => {
    if (!evaluation || !exam) return [];
    const byQ = new Map<number, BubbleRead>();
    evaluation.questions.forEach((q) => byQ.set(q.question, q));
    const lines: BreakdownLine[] = [];
    for (let q = 1; q <= exam.questionCount; q++) {
      const read = byQ.get(q);
      const keyAnswer = key[q] ?? null;
      if (read?.status === 'double') lines.push({ q, kind: 'double', answer: null, key: keyAnswer, marks: -rule.negativePerWrong });
      else if (!read || read.status !== 'ok' || !read.answer) lines.push({ q, kind: 'skipped', answer: null, key: keyAnswer, marks: 0 });
      else if (!keyAnswer) lines.push({ q, kind: 'nokey', answer: read.answer, key: null, marks: 0 });
      else if (read.answer === keyAnswer) lines.push({ q, kind: 'correct', answer: read.answer, key: keyAnswer, marks: rule.marksPerCorrect });
      else lines.push({ q, kind: 'wrong', answer: read.answer, key: keyAnswer, marks: -rule.negativePerWrong });
    }
    return lines;
  }, [evaluation, exam, key, rule]);

  const counts = useMemo<Record<BreakdownKind, number>>(() => {
    const c: Record<BreakdownKind, number> = { correct: 0, wrong: 0, skipped: 0, double: 0, nokey: 0 };
    breakdown.forEach((l) => c[l.kind]++);
    return c;
  }, [breakdown]);

  const meritPosition = useMemo(() => {
    if (!result || !result.roll || !exam) return null;
    const others = db.omr_results.filter((r) => r.examId === result.examId && r.id !== result.id);
    return 1 + others.filter((r) => r.percent > result.percent || (r.percent === result.percent && r.score > result.score)).length;
  }, [db.omr_results, exam, result]);

  const visibleLines = filter === 'all' ? breakdown : breakdown.filter((l) => l.kind === filter);
  const keyComplete = exam ? keyCompleteness(exam.answerKeys[form.set] ?? {}, exam.questionCount) : 0;
  const displayedName = student?.name || (form.name.trim() && result?.roll === form.roll.trim() ? form.name.trim() : '');

  return (
    <div className="space-y-5">
      <Card
        title="OMR scanner – phone camera / image scan"
        subtitle="Select the student's set, enter roll & name, then upload a phone photo, use the camera, or simulate a phone scan. The reader grades against the saved set rules instantly."
        icon={<ScanLine className="w-4 h-4" />}
        actions={
          <>
            <Button variant="secondary" icon={<Upload className="w-3.5 h-3.5" />} onClick={() => fileRef.current?.click()} disabled={busy}>
              Upload phone photo
            </Button>
            <Button variant="secondary" icon={<Camera className="w-3.5 h-3.5" />} onClick={() => setWebcamOpen(true)} disabled={busy}>
              Use camera
            </Button>
            <Button icon={<Smartphone className="w-3.5 h-3.5" />} onClick={() => void simulatePhoneScan()} disabled={busy}>
              Simulate Phone Scan
            </Button>
            <Button variant="dark" icon={<Layers className="w-3.5 h-3.5" />} onClick={() => void loadBatch()} disabled={busy || !exam}>
              Scan 6 sample sheets
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/bmp"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = '';
              }}
            />
          </>
        }
      >
        {/* Student panel */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 mb-2 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Student
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_auto] gap-2 items-end">
            <Field label="Student's set">
              <Segmented<SetCode>
                value={form.set}
                onChange={(set) => setForm((f) => ({ ...f, set }))}
                size="sm"
                options={SETS.map((s) => ({ value: s, label: <span className="font-mono">{SET_LABELS[s].replace('Set ', '')}</span> }))}
              />
            </Field>
            <Field label="Roll number">
              <input className={inputClass + ' font-mono'} placeholder="e.g. 100901 (filled from roster below)" value={form.roll} onChange={(e) => setForm((f) => ({ ...f, roll: e.target.value.replace(/[^\d]/g, '').slice(0, 8) }))} inputMode="numeric" />
            </Field>
            <Field label="Student name">
              <input className={inputClass} placeholder="Full name – links or creates the student record" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </Field>
            <div className="flex gap-1.5 pb-0.5">
              <select
                className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 max-w-[180px]"
                value=""
                onChange={(e) => {
                  const s = db.students.find((x) => x.id === e.target.value);
                  if (s) setForm((f) => ({ ...f, roll: s.roll, name: s.name }));
                }}
              >
                <option value="">Pick from roster…</option>
                {db.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll} – {s.name}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                size="md"
                icon={<Save className="w-3.5 h-3.5" />}
                disabled={!form.roll.trim()}
                onClick={() => {
                  void ensureStudent(form.roll.trim(), form.name);
                  toast(form.name.trim() ? 'Student record linked/updated' : 'Enter a name to save it with this roll', form.name.trim() ? 'success' : 'info');
                }}
                title="Create or update the student record for this roll & name"
              >
                Save student
              </Button>
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-600 flex items-center gap-1.5">
            <AlertTriangle className="w-3 h-3 text-indigo-500" />
            Grading uses {exam ? `${SET_LABELS[form.set]} rules: +${rule.marksPerCorrect} per correct, −${rule.negativePerWrong} per wrong · key ${keyComplete}/${exam.questionCount}` : 'no active exam – create one in Answer Key Setup'}.
            The sheet's own set bubble and roll are cross-checked and any mismatch is flagged.
          </div>
        </div>

        <div
          className={cn(
            'mt-3 rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition cursor-pointer',
            dragOver ? 'border-indigo-500 bg-indigo-50/60' : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50',
          )}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
        >
          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-slate-200 flex items-center justify-center text-indigo-600">
            {busy ? <span className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" /> : <ImageIcon className="w-5 h-5" />}
          </div>
          <div className="mt-3 text-sm font-bold text-slate-900">{busy ? batchText || 'Reading sheet…' : 'Drop a phone photo of the answer sheet here, or tap to browse'}</div>
          <div className="text-xs text-slate-500 mt-1 max-w-md">JPG / PNG photos. On phones, the file picker opens the rear camera. Best results when all four black corner markers are visible and the sheet is in portrait orientation.</div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1"><Boxes className="w-3.5 h-3.5" /> 4-corner alignment & deskew</span>
            <span className="flex items-center gap-1"><Hash className="w-3.5 h-3.5" /> 6-digit roll + set bubble read</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> double-mark & blank detection</span>
          </div>
        </div>
        {error && (
          <div className="mt-3 flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            {error}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Preview */}
        <div className="xl:col-span-7 space-y-4">
          <Card
            title={label || 'Aligned sheet preview'}
            subtitle={output ? `Perspective-corrected to ${WARP_W}×${WARP_H}px (150 DPI)` : 'Processed sheet with grading overlay'}
            icon={<ImageIcon className="w-4 h-4" />}
            actions={source ? <Badge tone={source === 'sample' ? 'purple' : source === 'webcam' ? 'cyan' : 'blue'}>{source === 'sample' ? 'Simulated scan' : source === 'webcam' ? 'Camera' : 'Phone photo'}</Badge> : undefined}
            bodyClassName="p-3"
          >
            {!output ? (
              <EmptyState icon={<Smartphone className="w-5 h-5" />} title="No sheet scanned yet" description="Upload a phone photo, use the camera, or click “Simulate Phone Scan” to test the reader against your saved answer key." />
            ) : (
              <>
                <div className="relative bg-slate-900 rounded-xl overflow-hidden">
                  <canvas ref={canvasRef} className="w-full h-auto block" />
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-3 text-[11px] font-semibold">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: OVERLAY_COLORS.correct }} /> Correct</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: OVERLAY_COLORS.wrong }} /> Wrong</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: OVERLAY_COLORS.blank }} /> Skipped / blank</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: OVERLAY_COLORS.double }} /> Double-marked</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: OVERLAY_COLORS.roll }} /> Roll / set digit</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2" style={{ borderColor: OVERLAY_COLORS.corner }} /> Corner marker</span>
                </div>
                <label className="block mt-3">
                  <span className="text-[11px] font-bold text-slate-600">Fill sensitivity: {Math.round(fillThreshold * 100)}% (lighter pen marks → lower)</span>
                  <input type="range" min={0.2} max={0.8} step={0.05} className="mt-1.5 w-full accent-indigo-600" value={fillThreshold} onChange={(e) => setFillThreshold(Number(e.target.value))} />
                </label>
              </>
            )}
          </Card>

          {log.length > 0 && (
            <Card title="Engine log" subtitle={`${output?.totalMs} ms total`} icon={<ScanLine className="w-4 h-4" />} bodyClassName="p-3">
              <div className="space-y-1">
                {log.map((l, i) => (
                  <div key={i} className="flex items-center justify-between text-[11px] px-2 py-1 rounded-lg hover:bg-slate-50">
                    <span className="text-slate-700">
                      <span className="text-emerald-600 font-bold mr-1.5">✓</span>
                      {l.step}
                      {l.detail && <span className="text-slate-400 ml-1.5">– {l.detail}</span>}
                    </span>
                    <span className="font-mono text-slate-500">{l.ms} ms</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Result panel */}
        <div className="xl:col-span-5 space-y-4">
          {!exam && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              No active exam. The reader will still detect bubbles, but grading needs an exam with a saved answer key.
            </div>
          )}

          {output && evaluation && (
            <>
              <Card title="Decoded sheet" subtitle={label} icon={<Hash className="w-4 h-4" />}>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10.5px] font-bold uppercase text-slate-500">Roll on sheet</div>
                    <div className="text-lg font-black font-mono text-slate-900 mt-0.5">{evaluation.roll?.value ?? '—'}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10.5px] font-bold uppercase text-slate-500">Set bubble</div>
                    <div className="text-sm font-black text-slate-900 mt-1">{evaluation.set.value ? `${SET_LABELS[evaluation.set.value]}` : <span className="text-amber-600 text-xs font-bold">Not detected</span>}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10.5px] font-bold uppercase text-slate-500">Grid</div>
                    <div className="text-sm font-black text-slate-900 mt-1">{output.grid ? `${output.grid.blocks} × ${output.grid.rows}` : '—'}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10.5px] font-bold uppercase text-slate-500">Corner markers</div>
                    <div className={cn('text-sm font-black mt-1', output.cornersDetected === 4 ? 'text-emerald-600' : 'text-amber-600')}>{output.cornersDetected} / 4 locked</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10.5px] font-bold uppercase text-slate-500">Skew corrected</div>
                    <div className="text-sm font-black text-slate-900 mt-1">{output.skewDeg}°</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <div className="text-[10.5px] font-bold uppercase text-slate-500">Bubbles read</div>
                    <div className="text-sm font-black text-slate-900 mt-1">{output.bubbleCount}</div>
                  </div>
                </div>
              </Card>

              {result && (
                <Card title="Instant grading" subtitle={exam ? `${exam.name} · ${SET_LABELS[result.set ?? form.set]} rules +${rule.marksPerCorrect} / −${rule.negativePerWrong}` : 'No exam – ungraded counts only'} icon={<CheckCircle2 className="w-4 h-4" />}>
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <div className="text-3xl font-black text-slate-900">
                        {result.score} <span className="text-base text-slate-400 font-bold">/ {result.maxScore}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        GPA <strong>{result.gpa.toFixed(2)}</strong> · Merit position <strong>#{meritPosition ?? '—'}</strong> · {result.percent}%
                      </div>
                    </div>
                    <Badge tone={result.roll ? 'green' : 'amber'}>{result.roll ? 'Saved to Merit List & Result Cards' : 'Roll missing'}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                    {[
                      { l: 'Correct', v: counts.correct, c: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
                      { l: 'Wrong', v: counts.wrong + counts.double, c: 'text-rose-600 bg-rose-50 border-rose-200' },
                      { l: 'Skipped', v: counts.skipped, c: 'text-amber-700 bg-amber-50 border-amber-200' },
                      { l: 'Double', v: counts.double, c: 'text-orange-600 bg-orange-50 border-orange-200' },
                    ].map((s) => (
                      <div key={s.l} className={cn('rounded-xl border p-2', s.c)}>
                        <div className="text-lg font-black">{s.v}</div>
                        <div className="text-[10px] font-bold uppercase">{s.l}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                    {displayedName ? (
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xs">{displayedName.split(' ').map((p) => p[0]).slice(0, 2).join('')}</div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">{displayedName}</div>
                          <div className="text-[11px] text-slate-500">{student?.className || 'Class not set'} · Guardian {student?.guardianPhone || 'phone not provided'}</div>
                        </div>
                        <Badge tone="green">Linked by roll</Badge>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <UserPlus className="w-4 h-4 text-slate-400" />
                        Roll {result.roll ?? '—'} is not in the roster yet. Enter the student's name above and press “Save student”.
                      </div>
                    )}
                  </div>
                  {result.warnings.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {result.warnings.slice(0, 6).map((w, i) => (
                        <div key={i} className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                          <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" /> {w}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              <Card title="Question-by-question breakdown" subtitle={`${breakdown.length} questions · tap a filter`} icon={<Filter className="w-4 h-4" />} bodyClassName="p-3">
                <div className="flex flex-wrap gap-1">
                  {(['all', 'correct', 'wrong', 'skipped', 'double'] as Array<BreakdownKind | 'all'>).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFilter(k)}
                      className={cn('px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer', filter === k ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50')}
                    >
                      {k === 'all' ? `All (${breakdown.length})` : `${KIND_META[k].label} (${counts[k]})`}
                    </button>
                  ))}
                </div>
                <div className="mt-2 max-h-[300px] overflow-y-auto divide-y divide-slate-100">
                  {visibleLines.length === 0 && <div className="text-xs text-slate-500 py-4 text-center">No questions in this category.</div>}
                  {visibleLines.map((l) => (
                    <div key={l.q} className="flex items-center justify-between py-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-600 w-8">Q{l.q}</span>
                        <span className="font-mono text-slate-800">Answer <strong>{l.answer ?? '—'}</strong></span>
                        <span className="font-mono text-slate-500">Key <strong>{l.key ?? '—'}</strong></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-bold', KIND_META[l.kind].chip)}>
                          {KIND_META[l.kind].icon}
                          {KIND_META[l.kind].label}
                        </span>
                        <span className={cn('font-mono font-bold w-14 text-right', l.marks > 0 ? 'text-emerald-600' : l.marks < 0 ? 'text-rose-600' : 'text-slate-400')}>
                          {l.marks > 0 ? `+${l.marks}` : l.marks < 0 ? `${l.marks}` : '0'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>

      <WebcamCaptureModal open={webcamOpen} onClose={() => setWebcamOpen(false)} onCapture={(blob) => void loadImageFromFile(blob).then((img) => runScan(img, 'Camera capture', 'webcam', { ...form }))} />
    </div>
  );
};
