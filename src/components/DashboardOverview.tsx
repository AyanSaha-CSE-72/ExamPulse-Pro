import React, { type ReactNode } from 'react';
import {
  FileSpreadsheet,
  Users,
  ScanLine,
  Award,
  ArrowRight,
  MessageSquareText,
  GraduationCap,
  Database,
  Server,
  HardDrive,
  ListOrdered,
} from 'lucide-react';
import type { Exam, OMRScanResult, TabId } from '../types/exam';
import type { BackendMode } from '../services/gateway';
import { EXAM_PRESETS } from '../utils/presets';
import { keyCompleteness, formatDate, formatDateTime } from '../utils/helpers';
import { Badge, Button, StatCard } from './ui';
import { cn } from '../utils/cn';

interface DashboardOverviewProps {
  exams: Exam[];
  students: StudentLike[];
  results: OMRScanResult[];
  smsLogs: SmsLogLike[];
  activeExam: Exam | undefined;
  backend: BackendMode | 'checking';
  smsBalance: number;
  onNavigate: (tab: TabId) => void;
  onGenerateForExam: (examId: string) => void;
  onGeneratePreset: (presetId: string) => void;
}

interface StudentLike {
  id: string;
  roll: string;
  name: string;
  className: string;
}
interface SmsLogLike {
  id: string;
  status: string;
  studentName: string;
  createdAt: string;
  simulated: boolean;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  exams,
  students,
  results,
  smsLogs,
  activeExam,
  backend,
  smsBalance,
  onNavigate,
  onGenerateForExam,
  onGeneratePreset,
}) => {
  const activeResults = results.filter((r) => activeExam && r.examId === activeExam.id);
  const linked = results.filter((r) => students.some((s) => s.roll === r.roll)).length;
  const delivered = smsLogs.filter((l) => l.status === 'Delivered').length;
  const recentScans = [...results].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)).slice(0, 6);
  const recentSms = [...smsLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  const steps: Array<{ n: string; title: string; text: string; tab: TabId; icon: ReactNode }> = [
    { n: '1', title: 'Set & marks configuration', text: 'Set 1–4 keys, points, negative marking', tab: 'answer-key', icon: <GraduationCap className="w-4 h-4" /> },
    { n: '2', title: 'Print OMR sheets', text: 'A4 with corner markers & roll grid', tab: 'omr-generator', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { n: '3', title: 'Phone camera scanning', text: 'Upload photo, camera or simulate', tab: 'scanner', icon: <ScanLine className="w-4 h-4" /> },
    { n: '4', title: 'Grading & merit list', text: 'Score, GPA, merit position', tab: 'merit-list', icon: <ListOrdered className="w-4 h-4" /> },
    { n: '5', title: 'Result cards & guardian SMS', text: 'PDF cards, BulkSMSBD / SSL Wireless', tab: 'result-cards', icon: <MessageSquareText className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 md:p-8 shadow-xl border border-slate-800">
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
            <Database className="w-3.5 h-3.5" />
            <span>{backend === 'server' ? 'Connected to ExamPulse API server' : 'Browser storage mode – data stays on this device'}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight">Exam, OMR Scanning & Results Workflow</h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            Create an exam with marking rules and Set A–D answer keys, print scanner-grade A4 OMR sheets, grade scanned sheets with the pixel-analysis reader,
            publish the merit list and notify guardians by SMS.
          </p>
          <div className="pt-2 flex items-center gap-3 flex-wrap">
            <Button variant="primary" size="lg" icon={<GraduationCap className="w-4 h-4" />} onClick={() => onNavigate('answer-key')} className="!bg-indigo-500 hover:!bg-indigo-400">
              Set up exams & answer keys
              <ArrowRight className="w-4 h-4 ml-1 opacity-70" />
            </Button>
            <Button size="lg" icon={<ScanLine className="w-4 h-4" />} onClick={() => onNavigate('scanner')} className="bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700 !shadow-none">
              Scan OMR sheets
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Exams configured" value={exams.length} icon={<GraduationCap className="w-4 h-4" />} hint={`${exams.filter((e) => e.mode === 'Admission').length} admission · ${exams.filter((e) => e.mode === 'Academic').length} academic`} />
        <StatCard label="Students in roster" value={students.length} icon={<Users className="w-4 h-4" />} tone="sky" hint={`${linked} scanned sheet(s) auto-linked by roll`} />
        <StatCard label={`Scanned – ${activeExam ? activeExam.questionCount + ' Q' : 'no exam'}`} value={activeResults.length} icon={<ScanLine className="w-4 h-4" />} tone="emerald" hint={activeExam ? activeExam.name : 'Create an exam to start grading'} />
        <StatCard label="SMS balance (BDT)" value={smsBalance.toFixed(2)} icon={<MessageSquareText className="w-4 h-4" />} tone="purple" hint={`${delivered} delivered · ${smsLogs.length} total · ${backend === 'local' ? 'simulated gateway' : 'live gateway'}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">Workflow</h3>
              <p className="text-xs text-slate-500">Five steps from exam setup to guardian SMS</p>
            </div>
            <Badge tone={backend === 'server' ? 'green' : 'amber'}>
              {backend === 'server' ? <Server className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
              {backend === 'server' ? 'Server mode' : 'Local mode'}
            </Badge>
          </div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2">
            {steps.map((s, i) => (
              <button
                key={s.n}
                type="button"
                onClick={() => onNavigate(s.tab)}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-xl border text-left transition cursor-pointer',
                  i === 0 ? 'border-indigo-200 bg-indigo-50/50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0">{s.n}</span>
                <span>
                  <span className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">{s.icon} {s.title}</span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">{s.text}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          {activeExam ? (
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm border border-slate-800">
              <div className="flex items-center gap-2 text-indigo-400 font-bold text-[11px] uppercase tracking-wider">
                <Award className="w-4 h-4" />
                Active exam
              </div>
              <h4 className="text-base font-bold mt-2 leading-snug">{activeExam.name}</h4>
              <p className="text-xs text-slate-300 mt-1">
                <Badge tone={activeExam.mode === 'Admission' ? 'purple' : 'blue'}>{activeExam.mode}</Badge>
                <span className="ml-2">{activeExam.questionCount} MCQs · {activeExam.setMarking ? 'per-set marking' : `+${activeExam.marking.marksPerCorrect} / −${activeExam.marking.negativePerWrong}`}</span>
              </p>
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {(['A', 'B', 'C', 'D'] as const).map((s) => {
                  const n = keyCompleteness(activeExam.answerKeys[s], activeExam.questionCount);
                  const full = n === activeExam.questionCount;
                  return (
                    <div key={s} className={cn('rounded-lg px-2 py-1.5 text-center border', full ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-amber-500/40 bg-amber-500/10')}>
                      <div className="text-[10px] font-bold text-slate-300">{s === 'A' ? 'Set 1' : s === 'B' ? 'Set 2' : s === 'C' ? 'Set 3' : 'Set 4'}</div>
                      <div className={cn('text-sm font-black', full ? 'text-emerald-300' : 'text-amber-300')}>{n}/{activeExam.questionCount}</div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400 mt-2">Exam date {formatDate(activeExam.examDate)} · {activeExam.className}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="sm" icon={<FileSpreadsheet className="w-3.5 h-3.5" />} onClick={() => onGenerateForExam(activeExam.id)} className="bg-indigo-500 hover:bg-indigo-400 !shadow-none">
                  Generate OMR sheets
                </Button>
                <Button size="sm" variant="secondary" icon={<ScanLine className="w-3.5 h-3.5" />} onClick={() => onNavigate('scanner')} className="!bg-slate-800 !border-slate-700 !text-slate-100 hover:!bg-slate-700">
                  Scan answer sheets
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800">
              <h4 className="font-bold">No active exam</h4>
              <p className="text-xs text-slate-300 mt-1">Create an exam and set it active to start scanning and grading.</p>
              <Button size="sm" className="mt-3" onClick={() => onNavigate('answer-key')}>Create exam</Button>
            </div>
          )}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">OMR layout presets</span>
              <span className="text-[11px] text-slate-400">{EXAM_PRESETS.length} templates</span>
            </div>
            <div className="mt-2 space-y-1">
              {EXAM_PRESETS.map((p) => (
                <button key={p.id} type="button" onClick={() => onGeneratePreset(p.id)} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer">
                  <span className="text-xs text-slate-700 truncate">{p.title}</span>
                  <span className="text-[10px] font-mono font-bold text-slate-500 shrink-0 ml-2">{p.questionCount} Q</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-2"><ScanLine className="w-4 h-4 text-indigo-600" /> Recent scanned sheets</h3>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('merit-list')}>Open merit list <ArrowRight className="w-3.5 h-3.5" /></Button>
          </div>
          {recentScans.length === 0 ? (
            <p className="text-xs text-slate-500 mt-4">No sheets scanned yet. Open the OMR Scanner and load a sample sheet to see grading in action.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {recentScans.map((r) => {
                const stu = students.find((s) => s.roll === r.roll);
                return (
                  <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{stu?.name || 'Unlinked roll'}</div>
                      <div className="text-slate-500 font-mono">Roll {r.roll || '—'} · Set {r.set || '—'} · {formatDateTime(r.scannedAt)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-black text-slate-900">{r.score} / {r.maxScore}</div>
                      <div className="text-slate-500">GPA {r.gpa.toFixed(2)} · Merit #{r.meritPosition ?? '—'}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <h3 className="font-bold text-slate-900 flex items-center gap-2"><MessageSquareText className="w-4 h-4 text-indigo-600" /> SMS activity</h3>
          {recentSms.length === 0 ? (
            <p className="text-xs text-slate-500 mt-4">No SMS sent yet. Use “Send Bulk Result SMS” from the Merit List tab.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {recentSms.map((l) => (
                <div key={l.id} className="flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{l.studentName}</div>
                    <div className="text-slate-500">{formatDateTime(l.createdAt)} {l.simulated && <span className="text-amber-600">· simulated</span>}</div>
                  </div>
                  <Badge tone={l.status === 'Delivered' ? 'green' : l.status === 'Failed' ? 'red' : l.status === 'Sent' ? 'blue' : 'slate'}>{l.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
