import React from 'react';
import {
  GraduationCap,
  Smartphone,
  ListOrdered,
  IdCard,
  ArrowRight,
  Database,
  Server,
  HardDrive,
  MessageSquareText,
  ScanLine,
  FileSpreadsheet,
  Calculator,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { TabId } from '../types/exam';
import type { SetCode } from '../types/omr';
import { useAppData } from '../services/AppDataProvider';
import { Badge, Button, Card } from './ui';
import { keyCompleteness, markingForSet } from '../utils/helpers';
import { cn } from '../utils/cn';

interface Stage {
  n: string;
  title: string;
  tab: TabId;
  icon: React.ReactNode;
  accent: string;
  you: string[];
  system: string[];
  stored: string;
  live: string;
}

const SETS: SetCode[] = ['A', 'B', 'C', 'D'];

export const AboutTab: React.FC<{ onNavigate: (tab: TabId) => void }> = ({ onNavigate }) => {
  const { db, activeExam, backend, institute } = useAppData();
  const graded = db.omr_results.filter((r) => r.examId === activeExam?.id).length;
  const delivered = db.sms_logs.filter((l) => l.status === 'Delivered').length;
  const minKey = activeExam ? Math.min(...SETS.map((s) => keyCompleteness(activeExam.answerKeys[s], activeExam.questionCount))) : 0;
  const rule = activeExam ? markingForSet(activeExam, 'A') : { marksPerCorrect: 1, negativePerWrong: 0 };

  const stages: Stage[] = [
    {
      n: '01',
      title: 'Set & Marks Configuration',
      tab: 'answer-key',
      icon: <GraduationCap className="w-4 h-4" />,
      accent: 'bg-indigo-600',
      you: [
        'Create an exam in Academic or Admission mode',
        'Pick number of questions: 10, 20, 30 or 50',
        'Set points per correct answer (1.0, 2.0 or custom) and negative marking per wrong answer (0, 0.25, 0.5)',
        'Fill the answer key of Set 1, Set 2, Set 3 and Set 4 independently with the bubble selector or bulk paste',
      ],
      system: [
        'Validates every bubble and blocks duplicates / out-of-range options',
        'Instantly saves each change to the system (browser localStorage, or the API server when connected)',
        'Marks the active exam whose key the scanner grades against',
      ],
      stored: 'Exams → questionCount, marking, setMarking, answerKeys {A, B, C, D}',
      live: activeExam ? `${activeExam.name} · ${minKey}/${activeExam.questionCount} keyed in every set · +${rule.marksPerCorrect} / −${rule.negativePerWrong}` : 'No exam created yet',
    },
    {
      n: '02',
      title: 'Phone Camera Scanning',
      tab: 'scanner',
      icon: <Smartphone className="w-4 h-4" />,
      accent: 'bg-sky-600',
      you: [
        'Print A4 sheets with 4 corner markers, a 6-digit roll grid and set bubbles (Sheet Generator)',
        "Select the student's set, enter roll & name",
        'Upload a phone photo, use the phone/laptop camera, or click “Simulate Phone Scan”',
      ],
      system: [
        'Grayscale → Otsu darkness threshold → connected components',
        'Detects the 4 corner markers and computes a homography to deskew & perspective-correct the page',
        'Clusters bubbles into rows/columns, measures fill ratio per bubble, reads roll digits and the set bubble',
        'Flags double-marked, blank and unreadable bubbles',
      ],
      stored: 'Nothing yet – detection runs in-memory on the Canvas (≈150 ms per sheet)',
      live: `${graded} sheet(s) graded for the active exam`,
    },
    {
      n: '03',
      title: 'Automated Grading & Merit List',
      tab: 'merit-list',
      icon: <ListOrdered className="w-4 h-4" />,
      accent: 'bg-emerald-600',
      you: ['Review the question-by-question breakdown (Correct / Wrong / Skipped)', 'Export the merit list to CSV / Excel'],
      system: [
        'Compares detected answers with the saved key of the selected set',
        'Score = correct × points − wrong × negative (skipped = 0, double-marked = wrong)',
        'Computes percentage and GPA on the Bangladesh 5.0 scale, ranks candidates by percentage',
        'Links the roll number to the roster so names, class and guardian phones auto-fill',
      ],
      stored: 'OMR_Results (one per exam + roll, replaced on rescan) · Students (roll-linked)',
      live: `${db.omr_results.length} graded result(s) · ${db.students.length} students in roster`,
    },
    {
      n: '04',
      title: 'Result Card & Guardian SMS',
      tab: 'result-cards',
      icon: <IdCard className="w-4 h-4" />,
      accent: 'bg-amber-500',
      you: ['Open individual result cards or print all cards as PDF', 'Send bulk result SMS to all guardians', 'Track delivery and remaining balance'],
      system: [
        'Generates result cards with score, breakdown, GPA and merit position',
        'Renders Bangla Unicode or English SMS templates per student',
        'Dispatches through BulkSMSBD or SSL Wireless (via the API server) and records Sent / Delivered / Failed',
      ],
      stored: 'SMS_Logs (status, segments, cost, provider id) · Institutes (gateway settings, balance)',
      live: `${delivered} SMS delivered · balance ${institute.smsBalance.toFixed(2)} BDT · ${backend === 'server' ? 'live gateway via server' : 'simulated in local mode'}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white p-6 md:p-8 shadow-xl border border-slate-800">
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-3">
          <Badge tone="purple">About & system workflow</Badge>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight">How ExamPulse Pro works, end to end</h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            A complete OMR examination pipeline for Bangladeshi institutes: configure sets and marks, print scanner-grade sheets, grade phone-camera scans in the browser,
            publish merit lists and result cards, and notify guardians by SMS – with every record saved to the system as you work.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {['React 19 + Vite + Tailwind 4', 'Canvas 2D pixel-analysis OMR engine', 'localStorage / Express REST data layer', 'BulkSMSBD & SSL Wireless gateways', 'Bangla Unicode SMS'].map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200">
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Pipeline */}
      <div>
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-600" /> The four-stage workflow
        </h2>
        <p className="text-xs text-slate-500 mt-1">Each stage hands its output to the next; click a stage to open its tab.</p>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {stages.map((s, i) => (
            <div key={s.n} className="relative flex flex-col bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className={cn('h-1.5', s.accent)} />
              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between">
                  <span className={cn('w-9 h-9 rounded-xl text-white font-black text-sm flex items-center justify-center', s.accent)}>{s.n}</span>
                  <span className="text-slate-400">{s.icon}</span>
                </div>
                <h3 className="mt-3 text-sm font-extrabold text-slate-900 leading-snug">{s.title}</h3>
                <div className="mt-3 grid grid-cols-1 gap-3 text-[11px] flex-1">
                  <div>
                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">You do</div>
                    <ul className="space-y-1 text-slate-600">
                      {s.you.map((t, k) => (
                        <li key={k} className="flex gap-1.5">
                          <span className="text-indigo-500 mt-0.5">•</span>
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                    <div className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">System does</div>
                    <ul className="space-y-1 text-slate-600">
                      {s.system.map((t, k) => (
                        <li key={k} className="flex gap-1.5">
                          <span className="text-emerald-500 mt-0.5">✓</span>
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="mt-3 text-[10.5px] text-slate-500 flex items-start gap-1.5">
                  <Database className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                  <span>{s.stored}</span>
                </div>
                <div className="mt-2 text-[10.5px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-1.5">{s.live}</div>
                <button type="button" onClick={() => onNavigate(s.tab)} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-indigo-700 cursor-pointer">
                  Open {s.title.split(' ')[0].toLowerCase() === 'result' ? 'result cards' : s.title.toLowerCase()} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {i < stages.length - 1 && <div className="hidden xl:block absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-slate-900 text-white items-center justify-center shadow"><ArrowRight className="w-4 h-4 mx-auto" /></div>}
            </div>
          ))}
        </div>
      </div>

      {/* Architecture */}
      <Card title="System architecture" subtitle="Browser-side modules, the data gateway and the optional Node.js API with SMS gateways" icon={<Layers className="w-4 h-4" />}>
        <div className="space-y-0">
          <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 p-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider">Browser · React 19 (Vite + Tailwind CSS 4)</div>
              <Badge tone="blue">Runs entirely client-side</Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2 text-[11px]">
              {[
                ['Answer Key Setup', GraduationCap],
                ['Sheet Generator (A4 print)', FileSpreadsheet],
                ['OMR Scanner · Canvas engine', ScanLine],
                ['Merit List', ListOrdered],
                ['Result Cards', IdCard],
                ['SMS Center', MessageSquareText],
              ].map(([label, Icon]) => {
                const I = Icon as React.ElementType;
                return (
                  <div key={label as string} className="rounded-xl bg-white border border-indigo-100 p-2.5 flex items-center gap-2 font-semibold text-slate-800">
                    <I className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>{label as string}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 py-1 text-[10.5px] font-bold text-slate-500">
            <span className="h-4 w-px bg-slate-300" /> every save / load goes through the data gateway <span className="h-4 w-px bg-slate-300" />
          </div>
          <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
            <div className="rounded-xl bg-white border border-amber-100 p-3">
              <div className="flex items-center gap-2 font-extrabold text-amber-900 text-xs"><HardDrive className="w-4 h-4" /> Local mode (default)</div>
              <p className="mt-1 text-slate-600">Collections are persisted to browser <code className="font-mono bg-slate-100 px-1 rounded">localStorage</code> (key <code className="font-mono bg-slate-100 px-1 rounded">exampulse_db_v2</code>). Works offline; SMS delivery is simulated and clearly labelled.</p>
            </div>
            <div className="rounded-xl bg-white border border-amber-100 p-3">
              <div className="flex items-center gap-2 font-extrabold text-amber-900 text-xs"><Server className="w-4 h-4" /> Server mode</div>
              <p className="mt-1 text-slate-600">When the Express API answers <code className="font-mono bg-slate-100 px-1 rounded">GET /api/health</code>, the gateway switches to REST (<code className="font-mono bg-slate-100 px-1 rounded">PUT/GET /api/:collection</code>) and SMS are sent through real gateways. Current status: {backend === 'server' ? 'connected' : 'local'}.</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 py-1 text-[10.5px] font-bold text-slate-500">
            <span className="h-4 w-px bg-slate-300" /> HTTP JSON <span className="h-4 w-px bg-slate-300" />
          </div>
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">Node.js · Express API (server/)</div>
              <Badge tone="green">Optional – enables shared data & live SMS</Badge>
            </div>
            <div className="mt-3 grid grid-cols-1 lg:grid-cols-3 gap-3 text-[11px]">
              <div className="rounded-xl bg-white border border-emerald-100 p-3">
                <div className="font-bold text-slate-800">Collections (validated schemas)</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {['Institutes', 'Exams', 'Students', 'OMR_Results', 'SMS_Logs'].map((c) => (
                    <span key={c} className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-100 font-mono text-emerald-800">{c}</span>
                  ))}
                </div>
                <p className="mt-2 text-slate-500">JSON-file store by default; the repository layer maps 1:1 to MongoDB / Firestore / Supabase.</p>
              </div>
              <div className="rounded-xl bg-white border border-emerald-100 p-3">
                <div className="font-bold text-slate-800">SMS adapters</div>
                <ul className="mt-1.5 space-y-1 text-slate-600">
                  <li>BulkSMSBD – <code className="font-mono bg-slate-100 px-1 rounded">/api/smsapi</code>, balance via <code className="font-mono bg-slate-100 px-1 rounded">getBalanceApi</code></li>
                  <li>SSL Wireless – <code className="font-mono bg-slate-100 px-1 rounded">api/v3/send-sms</code> (+ bulk)</li>
                  <li>Delivery reports → <code className="font-mono bg-slate-100 px-1 rounded">POST /api/sms/dlr</code></li>
                </ul>
              </div>
              <div className="rounded-xl bg-white border border-emerald-100 p-3">
                <div className="font-bold text-slate-800">Guardians & privacy</div>
                <ul className="mt-1.5 space-y-1 text-slate-600">
                  <li className="flex gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> API keys are stored with the institute record only</li>
                  <li className="flex gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Sheets are processed in the browser – images never leave the device in local mode</li>
                  <li className="flex gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Roll numbers link results to students; phones are validated as 01XXXXXXXXX</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5" title="How the score is calculated" subtitle="Applied per set, so Set 1 and Set 2 may carry different points" icon={<Calculator className="w-4 h-4" />}>
          <div className="rounded-xl bg-slate-900 text-white p-4 font-mono text-xs space-y-1.5">
            <div>score = correct × points − wrong × negative</div>
            <div className="text-slate-400">skipped = 0 · double-marked counts as wrong</div>
            <div className="text-slate-400">percent = score / (questions × points) × 100</div>
            <div className="text-slate-400">GPA = Bangladesh 5.0 scale (≥80% → 5.00, ≥70% → 4.00 …)</div>
          </div>
          <div className="mt-3 text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-900">Example – 30 questions, +2.0 / −0.25:</strong> a student with 22 correct, 5 wrong and 3 skipped scores 22 × 2 − 5 × 0.25 = <strong>43.75 / 60</strong> (72.9%, GPA 4.00).
            Questions whose key was never saved are left unscored instead of being penalised.
          </div>
        </Card>

        <Card className="lg:col-span-7" title="Inside the optical reader" subtitle="Pixel-analysis pipeline executed for every scanned sheet" icon={<ScanLine className="w-4 h-4" />}>
          <ol className="space-y-2 text-xs">
            {[
              ['Grayscale conversion', 'RGB → luminance (0–255)'],
              ['Otsu threshold', 'separates ink from paper, robust to phone lighting'],
              ['Corner markers', 'finds the four 8.5 mm black squares in the quadrants'],
              ['Homography warp', 'maps the sheet to a 150-DPI A4 canvas – fixes tilt, keystone and scale'],
              ['Connected components', 'isolates bubble-sized shapes from text and frames'],
              ['Grid clustering', 'rows with 7+ bubbles become questions; 6-bubble rows become roll digits; the right-hand stack becomes the set code'],
              ['Fill ratio', 'dark pixels inside each bubble → marked / blank / double-marked'],
            ].map(([t, d], i) => (
              <li key={t} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-black flex items-center justify-center shrink-0">{i + 1}</span>
                <span>
                  <span className="font-bold text-slate-900">{t}</span> <span className="text-slate-500">– {d}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card title="Data model" subtitle="Five collections shared by every module" icon={<Database className="w-4 h-4" />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left px-5 py-2.5 font-bold">Collection</th>
                <th className="text-left px-5 py-2.5 font-bold">Purpose</th>
                <th className="text-left px-5 py-2.5 font-bold">Key fields</th>
                <th className="text-left px-5 py-2.5 font-bold">Written by</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ['Institutes', 'Institute profile, SMS gateway settings, balance', 'name, eiin, sms {gateway, apiKey, senderId, language, templates}, smsBalance', 'Settings'],
                ['Exams', 'Question count, marking rules and Set 1–4 answer keys', 'mode, questionCount, marking, setMarking, answerKeys {A–D}', 'Answer Key Setup'],
                ['Students', 'Roster with guardian phones for auto-linking', 'roll, name, className, guardianPhone', 'Students & Bulk Data, Scanner'],
                ['OMR_Results', 'One graded record per exam + roll', 'roll, set, correct, wrong, blank, double, score, percent, gpa, meritPosition', 'OMR Scanner'],
                ['SMS_Logs', 'Per-recipient delivery tracking', 'recipient, body, segments, status, cost, providerMessageId', 'Merit List & SMS, API server'],
              ].map((row) => (
                <tr key={row[0]} className="hover:bg-slate-50/60">
                  <td className="px-5 py-2 font-mono font-bold text-slate-900">{row[0]}</td>
                  <td className="px-5 py-2 text-slate-700">{row[1]}</td>
                  <td className="px-5 py-2 font-mono text-slate-600">{row[2]}</td>
                  <td className="px-5 py-2 text-slate-600">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="rounded-2xl bg-slate-900 text-white p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold">Ready to run a full cycle?</div>
          <p className="text-xs text-slate-300 mt-1">Open the Answer Key Setup, then scan a sheet with “Simulate Phone Scan” – results appear in the Merit List and Result Cards within seconds.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => onNavigate('answer-key')} className="!bg-slate-800 !border-slate-700 !text-slate-100 hover:!bg-slate-700">
            Answer Key Setup
          </Button>
          <Button onClick={() => onNavigate('scanner')} className="!bg-indigo-500 hover:!bg-indigo-400">
            Open OMR Scanner
          </Button>
        </div>
      </div>
    </div>
  );
};
