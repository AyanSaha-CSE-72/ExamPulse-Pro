import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  AlertTriangle,
  ClipboardPaste,
  Grid3x3,
  Shuffle,
  Star,
  KeyRound,
  Copy,
  GraduationCap,
  Database,
  Save,
  Award,
  Check,
  Cloud,
  HardDrive,
} from 'lucide-react';
import type { AnswerKeyMap, Exam, MarkingRule } from '../types/exam';
import type { ExamType, QuestionCount, SetCode } from '../types/omr';
import { useAppData } from '../services/AppDataProvider';
import { Badge, Button, Card, EmptyState, Field, Segmented, inputClass } from './ui';
import { LETTERS, SET_LABELS, keyCompleteness, markingForSet, nowIso, parseBulkAnswerKey, shuffledKey, uid } from '../utils/helpers';
import { cn } from '../utils/cn';

type SaveState = 'idle' | 'pending' | 'saved' | 'need-title';

const STANDARD_COUNTS: QuestionCount[] = [10, 20, 30, 50];
const SETS: SetCode[] = ['A', 'B', 'C', 'D'];

function blankExam(instituteId: string): Exam {
  return {
    id: uid('exam'),
    instituteId,
    name: '',
    mode: 'Academic',
    className: '',
    subjectName: '',
    examDate: new Date().toISOString().slice(0, 10),
    questionCount: 20,
    optionsCount: 4,
    marking: { marksPerCorrect: 1, negativePerWrong: 0 },
    answerKeys: { A: {}, B: {}, C: {}, D: {} },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

const trimKey = (key: AnswerKeyMap, count: number): AnswerKeyMap =>
  Object.fromEntries(Object.entries(key).filter(([q]) => Number(q) <= count));

export const AnswerKeySetupTab: React.FC = () => {
  const { db, institute, activeExamId, setActiveExam, saveExam, deleteExam, backend, toast } = useAppData();
  const [draftId, setDraftId] = useState<string | null>(activeExamId || null);
  const [draft, setDraft] = useState<Exam | null>(null);
  const [setTab, setSetTab] = useState<SetCode>('A');
  const [keyMode, setKeyMode] = useState<'bubbles' | 'paste'>('bubbles');
  const [pasteText, setPasteText] = useState('');
  const [pasteResult, setPasteResult] = useState<{ errors: string[]; filled: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const draftRef = useRef<Exam | null>(draft);
  draftRef.current = draft;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    if (draftId && !draft) {
      const saved = db.exams.find((e) => e.id === draftId);
      if (saved) setDraft(saved);
    }
  }, [db.exams, draftId, draft]);

  const exams = useMemo(() => [...db.exams].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [db.exams]);

  const patch = (p: Partial<Exam>): void => {
    setDraft((d) => (d ? { ...d, ...p } : d));
    setDirty(true);
  };

  /** Persists the current draft immediately (used by the Save button and before switching exams). */
  const saveNow = async (): Promise<boolean> => {
    const current = draftRef.current;
    if (!current) return false;
    if (!current.name.trim()) {
      setSaveState('need-title');
      toast('Give the exam a title first – nothing is saved until then.', 'error');
      return false;
    }
    const toSave: Exam = { ...current, name: current.name.trim(), updatedAt: nowIso() };
    await saveExam(toSave);
    setDirty(draftRef.current !== current);
    setSaveState('saved');
    setSavedAt(new Date().toLocaleTimeString());
    return true;
  };

  // Instant save: every change is written to localStorage (or the API server) shortly after it is made.
  useEffect(() => {
    if (!draft || !dirty) return;
    if (!draft.name.trim()) {
      setSaveState('need-title');
      return;
    }
    setSaveState('pending');
    const snapshot = draft;
    const timer = setTimeout(async () => {
      const toSave: Exam = { ...snapshot, name: snapshot.name.trim(), updatedAt: nowIso() };
      await saveExam(toSave);
      setDraftId(toSave.id);
      setDirty(draftRef.current !== snapshot);
      setSaveState('saved');
      setSavedAt(new Date().toLocaleTimeString());
    }, 450);
    return () => clearTimeout(timer);
  }, [draft, dirty, saveExam]);

  const selectExam = async (id: string): Promise<void> => {
    if (dirtyRef.current && draftRef.current?.name.trim()) {
      await saveExam({ ...draftRef.current, name: draftRef.current.name.trim(), updatedAt: nowIso() });
      setDirty(false);
    }
    setDraftId(id);
    setDraft(db.exams.find((e) => e.id === id) || null);
    setDirty(false);
    setPasteResult(null);
    setPasteText('');
    setSetTab('A');
  };

  const startNew = (): void => {
    setDraftId(null);
    setDraft(blankExam(institute.id));
    setDirty(true);
    setSaveState('need-title');
    setSetTab('A');
    setPasteResult(null);
  };

  const handleDelete = async (id: string): Promise<void> => {
    if (confirmId !== id) {
      setConfirmId(id);
      setTimeout(() => setConfirmId((c) => (c === id ? null : c)), 3000);
      return;
    }
    await deleteExam(id);
    setConfirmId(null);
    if (draftId === id) {
      setDraftId(null);
      setDraft(null);
      setDirty(false);
    }
    toast('Exam deleted', 'info');
  };

  const setKey = (set: SetCode, key: AnswerKeyMap): void => {
    if (!draft) return;
    patch({ answerKeys: { ...draft.answerKeys, [set]: key } });
  };

  const applyPaste = (): void => {
    if (!draft) return;
    const res = parseBulkAnswerKey(pasteText, draft.questionCount, draft.optionsCount);
    setPasteResult(res);
    setKey(setTab, { ...draft.answerKeys[setTab], ...res.key });
  };

  const copySetToAll = (): void => {
    if (!draft) return;
    const src = draft.answerKeys[setTab];
    const next = { ...draft.answerKeys };
    SETS.forEach((s) => (next[s] = { ...src }));
    patch({ answerKeys: next });
    toast(`${SET_LABELS[setTab]} copied to all four sets`, 'success');
  };

  const shuffleOthers = (): void => {
    if (!draft) return;
    const src = draft.answerKeys[setTab];
    if (keyCompleteness(src, draft.questionCount) < draft.questionCount) {
      toast(`Complete ${SET_LABELS[setTab]} first – shuffled sets are derived from it.`, 'error');
      return;
    }
    const next = { ...draft.answerKeys };
    SETS.filter((s) => s !== setTab).forEach((s, i) => (next[s] = shuffledKey(src, draft.questionCount, draft.optionsCount, 101 + i * 7 + setTab.charCodeAt(0))));
    patch({ answerKeys: next });
    toast(`Shuffled answer keys generated for the other sets`, 'success');
  };

  const patchSetMarking = (rule: MarkingRule): void => {
    if (!draft) return;
    const all = {} as Record<SetCode, MarkingRule>;
    SETS.forEach((s) => {
      all[s] = s === setTab ? rule : markingForSet(draft, s);
    });
    patch({ setMarking: all });
  };

  const applyMarkingToAll = (rule: MarkingRule): void => patch({ marking: rule, setMarking: undefined });

  const onModeChange = (mode: ExamType): void => {
    if (!draft) return;
    patch({ mode, marking: { marksPerCorrect: draft.marking.marksPerCorrect, negativePerWrong: mode === 'Admission' ? 0.25 : 0 }, setMarking: undefined });
  };

  const onCountChange = (n: QuestionCount): void => {
    if (!draft) return;
    const keys = {} as Record<SetCode, AnswerKeyMap>;
    SETS.forEach((s) => (keys[s] = trimKey(draft.answerKeys[s], n)));
    patch({ questionCount: n, answerKeys: keys });
  };

  const currentKey = draft?.answerKeys[setTab] || {};
  const rule: MarkingRule = draft ? markingForSet(draft, setTab) : { marksPerCorrect: 1, negativePerWrong: 0 };
  const completeness = draft ? SETS.map((s) => keyCompleteness(draft.answerKeys[s], draft.questionCount)) : [];
  const allComplete = completeness.length > 0 && completeness.every((n) => n === (draft?.questionCount ?? 0));
  const countOptions: QuestionCount[] = draft && !STANDARD_COUNTS.includes(draft.questionCount) ? [...STANDARD_COUNTS, draft.questionCount].sort((a, b) => a - b) : STANDARD_COUNTS;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Exam list */}
      <div className="lg:col-span-4 space-y-3">
        <Card
          title="Your exams"
          subtitle={`${exams.length} exam(s) · saved to ${backend === 'server' ? 'API server' : 'browser localStorage'}`}
          icon={<GraduationCap className="w-4 h-4" />}
          actions={
            <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={startNew}>
              New exam
            </Button>
          }
          bodyClassName="p-3"
        >
          {exams.length === 0 && <EmptyState icon={<GraduationCap className="w-5 h-5" />} title="No exams yet" description="Create your first exam to define points, negative marking and the Set 1–4 answer keys." />}
          <div className="space-y-2">
            {exams.map((e) => {
              const minKey = Math.min(...SETS.map((s) => keyCompleteness(e.answerKeys[s], e.questionCount)));
              const active = e.id === activeExamId;
              const selected = e.id === draftId;
              return (
                <div
                  key={e.id}
                  className={cn('p-3 rounded-xl border transition cursor-pointer', selected ? 'border-indigo-400 bg-indigo-50/60' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50')}
                  onClick={() => void selectExam(e.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 leading-snug truncate">{e.name || 'Untitled exam'}</div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <Badge tone={e.mode === 'Admission' ? 'purple' : 'blue'}>{e.mode}</Badge>
                        <span className="text-[10.5px] font-mono text-slate-600">
                          {e.questionCount} Q · {e.setMarking ? 'per-set marks' : `+${e.marking.marksPerCorrect} / −${e.marking.negativePerWrong}`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setActiveExam(e.id);
                        toast(`"${e.name}" is now the active exam used by the OMR Scanner`, 'success');
                      }}
                      className={cn('p-1.5 rounded-lg cursor-pointer', active ? 'text-amber-500 bg-amber-50' : 'text-slate-300 hover:text-amber-500 hover:bg-amber-50')}
                      title={active ? 'Active exam (used by the OMR scanner)' : 'Set as active exam'}
                    >
                      <Star className="w-4 h-4" fill={active ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className={cn('text-[10.5px] font-semibold', minKey === e.questionCount ? 'text-emerald-600' : 'text-amber-600')}>
                      {minKey === e.questionCount ? 'All 4 sets complete' : `Keys incomplete (${minKey}/${e.questionCount})`}
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        void handleDelete(e.id);
                      }}
                      className={cn('text-[10.5px] font-bold px-1.5 py-0.5 rounded cursor-pointer', confirmId === e.id ? 'text-white bg-rose-600' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50')}
                    >
                      {confirmId === e.id ? 'Confirm delete' : 'Delete'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Editor */}
      <div className="lg:col-span-8 space-y-4">
        {!draft ? (
          <Card>
            <EmptyState
              icon={<KeyRound className="w-5 h-5" />}
              title={exams.length ? 'Select an exam to edit' : 'Create your first exam'}
              description="Choose Academic or Admission mode, set points per correct answer and negative marking, pick 10 / 20 / 30 / 50 questions, then fill the Set 1–4 answer keys with the bubble selector."
              action={
                <Button icon={<Plus className="w-4 h-4" />} onClick={startNew}>
                  Create new exam
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            <Card
              title={draftId ? 'Edit exam' : 'New exam'}
              subtitle={
                <span className="inline-flex items-center gap-1.5">
                  {saveState === 'pending' && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />}
                  {saveState === 'saved' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  {saveState === 'need-title' && <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                  <span>
                    {saveState === 'pending' && 'Saving to system…'}
                    {saveState === 'saved' && `Saved to ${backend === 'server' ? 'server' : 'localStorage'}${savedAt ? ` · ${savedAt}` : ''}`}
                    {saveState === 'need-title' && 'Enter a title to enable instant save'}
                    {saveState === 'idle' && 'All changes saved'}
                  </span>
                </span>
              }
              icon={<Award className="w-4 h-4" />}
              actions={
                <>
                  {allComplete && (
                    <Badge tone="green">
                      <CheckCircle2 className="w-3 h-3" /> Keys complete
                    </Badge>
                  )}
                  <Button variant="secondary" icon={<Save className="w-3.5 h-3.5" />} onClick={() => void saveNow()}>
                    Save to System
                  </Button>
                  <Button
                    variant="dark"
                    icon={<Star className="w-3.5 h-3.5" />}
                    onClick={async () => {
                      if (await saveNow()) {
                        setActiveExam(draftRef.current?.id ?? null);
                        toast('Exam saved and set as the active exam for the scanner', 'success');
                      }
                    }}
                  >
                    Set as Active Exam
                  </Button>
                </>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Exam title" className="md:col-span-2">
                  <input className={inputClass} value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="e.g. HSC Test Exam 2026 – Physics MCQ" autoFocus />
                </Field>
                <Field label="Exam mode">
                  <Segmented<ExamType>
                    value={draft.mode}
                    onChange={onModeChange}
                    options={[
                      { value: 'Academic', label: 'Academic (negative 0)' },
                      { value: 'Admission', label: 'Admission (negative 0.25)' },
                    ]}
                  />
                </Field>
                <Field label="Number of questions">
                  <div className="flex gap-1.5">
                    {countOptions.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onCountChange(n)}
                        className={cn('flex-1 py-2 rounded-xl border text-xs font-bold cursor-pointer', draft.questionCount === n ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Class / batch">
                  <input className={inputClass} value={draft.className} onChange={(e) => patch({ className: e.target.value })} placeholder="e.g. HSC 2026 - Science" />
                </Field>
                <Field label="Subject / paper">
                  <input className={inputClass} value={draft.subjectName} onChange={(e) => patch({ subjectName: e.target.value })} placeholder="e.g. Higher Mathematics" />
                </Field>
                <Field label="Exam date" className="md:col-span-2">
                  <input type="date" className={inputClass + ' md:max-w-[220px]'} value={draft.examDate} onChange={(e) => patch({ examDate: e.target.value })} />
                </Field>
              </div>

              <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
                {backend === 'server' ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
                {backend === 'server' ? 'Every change is saved instantly to the connected API server (Exams collection).' : 'Every change is saved instantly to browser localStorage – no separate save step needed.'}
              </div>
            </Card>

            {/* Set 1–4 configuration */}
            <Card
              title={`Set 1–4 configuration – ${SET_LABELS[setTab]}`}
              subtitle="Each set keeps its own answer key and (optionally) its own points & negative marking."
              icon={<KeyRound className="w-4 h-4" />}
              actions={
                <>
                  <Button size="sm" variant="secondary" icon={<Copy className="w-3.5 h-3.5" />} onClick={copySetToAll}>
                    Copy to all sets
                  </Button>
                  <Button size="sm" variant="secondary" icon={<Shuffle className="w-3.5 h-3.5" />} onClick={shuffleOthers}>
                    Shuffle other sets
                  </Button>
                </>
              }
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                {SETS.map((s, i) => {
                  const n = completeness[i];
                  const full = n === draft.questionCount;
                  const r = markingForSet(draft, s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSetTab(s);
                        setPasteResult(null);
                      }}
                      className={cn('px-2.5 py-2 rounded-xl border text-left cursor-pointer transition', setTab === s ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold">{SET_LABELS[s]}</span>
                        <span className={cn('text-[9.5px] font-mono px-1 rounded', setTab === s ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600')}>bubble {s}</span>
                      </div>
                      <div className={cn('mt-1 text-[10.5px] font-mono', setTab === s ? 'text-slate-300' : 'text-slate-500')}>
                        +{r.marksPerCorrect} / −{r.negativePerWrong}
                      </div>
                      <div className={cn('mt-0.5 text-[10.5px] font-bold', full ? 'text-emerald-500' : setTab === s ? 'text-amber-300' : 'text-amber-600')}>
                        {n}/{draft.questionCount} keyed
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-indigo-600" /> Points & negative marking for {SET_LABELS[setTab]}
                  </div>
                  <Button size="sm" variant="ghost" icon={<Copy className="w-3 h-3" />} onClick={() => applyMarkingToAll(rule)}>
                    Apply to all sets
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field label="Points per correct answer">
                    <div className="flex gap-1.5">
                      {[1, 2].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => patchSetMarking({ ...rule, marksPerCorrect: v })}
                          className={cn('flex-1 py-2 rounded-xl border text-xs font-bold cursor-pointer', rule.marksPerCorrect === v ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')}
                        >
                          {v.toFixed(1)}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        className={inputClass + ' !w-24 font-mono'}
                        value={rule.marksPerCorrect}
                        onChange={(e) => patchSetMarking({ ...rule, marksPerCorrect: Number(e.target.value) })}
                        title="Custom points"
                      />
                    </div>
                  </Field>
                  <Field label={`Negative marking per wrong answer (${draft.mode})`}>
                    <div className="flex gap-1.5">
                      {[0, 0.25, 0.5].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => patchSetMarking({ ...rule, negativePerWrong: v })}
                          className={cn('flex-1 py-2 rounded-xl border text-xs font-bold cursor-pointer', rule.negativePerWrong === v ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')}
                        >
                          −{v}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        step={0.05}
                        className={inputClass + ' !w-24 font-mono'}
                        value={rule.negativePerWrong}
                        onChange={(e) => patchSetMarking({ ...rule, negativePerWrong: Number(e.target.value) })}
                        title="Custom negative mark"
                      />
                    </div>
                  </Field>
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Score = (correct × {rule.marksPerCorrect}) − (wrong × {rule.negativePerWrong}). Skipped questions carry 0; double-marked bubbles count as wrong.
                  {draft.setMarking ? ' This set has its own rule.' : ' Currently the same rule applies to every set.'}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between flex-wrap gap-2">
                <Segmented
                  value={keyMode}
                  onChange={setKeyMode}
                  size="sm"
                  options={[
                    { value: 'bubbles', label: <span className="flex items-center gap-1"><Grid3x3 className="w-3.5 h-3.5" /> Bubble selector</span> },
                    { value: 'paste', label: <span className="flex items-center gap-1"><ClipboardPaste className="w-3.5 h-3.5" /> Bulk paste</span> },
                  ]}
                />
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Database className="w-3 h-3" />
                  {SET_LABELS[setTab]}: {completeness[SETS.indexOf(setTab)]}/{draft.questionCount} answers · instant save {backend === 'server' ? 'to server' : 'to localStorage'}
                </div>
              </div>

              {keyMode === 'paste' ? (
                <div className="mt-3 space-y-3">
                  <textarea
                    className={inputClass + ' font-mono min-h-[120px] leading-relaxed'}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={'1:A, 2:C, 3:B, 4:D, 5:A …\n(or one per line: 1 A ↵ 2 C ↵ 3 B, or a plain letter run: ACBDA…)'}
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button size="sm" icon={<CheckCircle2 className="w-3.5 h-3.5" />} onClick={applyPaste}>
                      Parse & apply to {SET_LABELS[setTab]}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setKey(setTab, {})}>
                      Clear {SET_LABELS[setTab]}
                    </Button>
                    {pasteResult && (
                      <span className="text-xs text-slate-600">
                        Parsed <strong>{pasteResult.filled}</strong> answers
                        {pasteResult.errors.length > 0 && <span className="text-rose-600"> · {pasteResult.errors.length} issue(s)</span>}
                      </span>
                    )}
                  </div>
                  {pasteResult && pasteResult.errors.length > 0 && (
                    <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5 space-y-0.5">
                      {pasteResult.errors.slice(0, 6).map((e, i) => (
                        <div key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" /> {e}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-1.5 max-h-[420px] overflow-y-auto p-1">
                  {Array.from({ length: draft.questionCount }).map((_, i) => {
                    const q = i + 1;
                    const answer = currentKey[q];
                    return (
                      <div key={q} className={cn('flex items-center justify-between px-2 py-1.5 rounded-lg border text-xs', answer ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50')}>
                        <span className="font-mono font-bold text-slate-700 w-7">#{q}</span>
                        <div className="flex items-center gap-1">
                          {LETTERS.slice(0, draft.optionsCount).map((L) => (
                            <button
                              key={L}
                              type="button"
                              onClick={() => {
                                const next = { ...currentKey };
                                if (next[q] === L) delete next[q];
                                else next[q] = L;
                                setKey(setTab, next);
                              }}
                              className={cn('w-6 h-6 rounded-full text-[11px] font-bold font-mono cursor-pointer transition', answer === L ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-300 hover:border-slate-500')}
                              title={`Question ${q} → ${L}`}
                            >
                              {L}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  );
};
