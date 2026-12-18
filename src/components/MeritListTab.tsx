import React, { useMemo, useState } from 'react';
import {
  Download,
  MessageSquareText,
  Users,
  Trash2,
  Award,
  AlertTriangle,
  Wallet,
  Phone,
  IdCard,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Zap,
} from 'lucide-react';
import type { SmsLog, TabId } from '../types/exam';
import { useAppData } from '../services/AppDataProvider';
import { buildMessage, countSegments, sendBulkSms, SMS_RATE_BDT, type SmsProgress } from '../services/sms';
import { downloadTextFile, formatDate, formatDateTime, isValidBdPhone, nowIso, toCsv, uid } from '../utils/helpers';
import { Badge, Button, Card, EmptyState, Modal } from './ui';
import { ResultCardsPrint } from './ResultCardsPrint';
import { cn } from '../utils/cn';

interface MeritListTabProps {
  onNavigate: (tab: TabId) => void;
}

const SMS_TONE: Record<SmsLog['status'], 'green' | 'red' | 'blue' | 'slate'> = { Delivered: 'green', Failed: 'red', Sent: 'blue', Queued: 'slate' };

export const MeritListTab: React.FC<MeritListTabProps> = ({ onNavigate }) => {
  const { db, institute, activeExamId, setActiveExam, deleteResult, clearResults, upsertSmsLogs, updateInstitute, backend, baseUrl, toast } = useAppData();
  const exams = db.exams;
  const [examId, setExamId] = useState<string>(activeExamId || '');
  const [showCards, setShowCards] = useState(false);
  const [confirmSms, setConfirmSms] = useState(false);
  const [sending, setSending] = useState<{ logs: SmsLog[]; progress: SmsProgress } | null>(null);
  const [balanceInfo, setBalanceInfo] = useState<{ value: number | null; source: string; at: string } | null>(null);

  const exam = exams.find((e) => e.id === examId) || exams[0];
  const effectiveExamId = exam?.id || '';
  const results = useMemo(() => db.omr_results.filter((r) => r.examId === effectiveExamId).sort((a, b) => (a.meritPosition ?? 9999) - (b.meritPosition ?? 9999) || b.score - a.score), [db.omr_results, effectiveExamId]);
  const studentByRoll = useMemo(() => new Map(db.students.map((s) => [s.roll, s])), [db.students]);
  const smsLogs = useMemo(() => db.sms_logs.filter((l) => l.examId === effectiveExamId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [db.sms_logs, effectiveExamId]);

  const stats = useMemo(() => {
    if (!results.length) return { n: 0, high: 0, avg: 0, pass: 0 };
    const high = Math.max(...results.map((r) => r.score));
    const avg = results.reduce((a, r) => a + r.percent, 0) / results.length;
    const pass = results.filter((r) => r.percent >= 33).length;
    return { n: results.length, high, avg, pass };
  }, [results]);

  const template = institute.sms.language === 'bn' ? institute.sms.templateBn : institute.sms.templateEn;
  const smsTargets = results.filter((r) => r.roll && studentByRoll.get(r.roll) && isValidBdPhone(studentByRoll.get(r.roll)?.guardianPhone || ''));
  const unlinked = results.filter((r) => !r.roll || !studentByRoll.get(r.roll));
  const sampleBody = smsTargets[0]
    ? buildMessage(template, {
        name: studentByRoll.get(smsTargets[0].roll as string)?.name,
        roll: smsTargets[0].roll,
        score: smsTargets[0].score,
        max: smsTargets[0].maxScore,
        gpa: smsTargets[0].gpa.toFixed(2),
        position: smsTargets[0].meritPosition ?? '—',
        exam: exam?.name ?? '',
        institute: institute.name,
        class: studentByRoll.get(smsTargets[0].roll as string)?.className ?? '',
        set: smsTargets[0].set ?? '',
      })
    : '';

  const exportCsv = (): void => {
    const rows: Array<Array<string | number>> = [
      ['Merit', 'Roll', 'Student Name', 'Class/Batch', 'Guardian Phone', 'Set', 'Correct', 'Wrong', 'Blank', 'Double', 'Score', 'Max Marks', 'Percent', 'GPA', 'Exam', 'Scanned At'],
      ...results.map((r) => {
        const s = r.roll ? studentByRoll.get(r.roll) : undefined;
        return [r.meritPosition ?? '', r.roll ?? '', s?.name ?? 'Unlinked', s?.className ?? '', s?.guardianPhone ?? '', r.set ?? '', r.correct, r.wrong, r.blank, r.double, r.score, r.maxScore, `${r.percent}%`, r.gpa.toFixed(2), exam?.name ?? '', formatDateTime(r.scannedAt)];
      }),
    ];
    downloadTextFile(`merit_list_${(exam?.name || 'exam').replace(/[^\w]+/g, '_').slice(0, 40)}.csv`, toCsv(rows));
    toast('Merit list exported (UTF-8 CSV, opens directly in Excel)', 'success');
  };

  const doSendSms = async (): Promise<void> => {
    if (!exam) return;
    setConfirmSms(false);
    const createdAt = nowIso();
    const logs: SmsLog[] = smsTargets.map((r) => {
      const s = studentByRoll.get(r.roll as string) as { name: string; guardianPhone: string; className: string };
      const body = buildMessage(template, {
        name: s.name,
        roll: r.roll,
        score: r.score,
        max: r.maxScore,
        gpa: r.gpa.toFixed(2),
        position: r.meritPosition ?? '—',
        exam: exam.name,
        institute: institute.name,
        class: s.className,
        set: r.set ?? '',
      });
      const segments = countSegments(body, institute.sms.language);
      return {
        id: uid('sms'),
        examId: exam.id,
        resultId: r.id,
        roll: r.roll as string,
        recipient: s.guardianPhone,
        studentName: s.name,
        gateway: institute.sms.gateway,
        language: institute.sms.language,
        body,
        segments,
        status: 'Queued',
        cost: Math.round(segments * SMS_RATE_BDT * 100) / 100,
        providerMessageId: null,
        error: null,
        simulated: backend === 'local',
        createdAt,
        updatedAt: createdAt,
      };
    });
    await upsertSmsLogs(logs);
    setSending({ logs, progress: { done: 0, total: logs.length, delivered: 0, failed: 0 } });
    try {
      const final = await sendBulkSms({
        logs,
        mode: backend === 'server' ? 'server' : 'local',
        baseUrl,
        onLogs: (ls) => {
          setSending((p) => (p ? { ...p, logs: ls } : p));
          void upsertSmsLogs(ls);
        },
        onProgress: (progress) => setSending((p) => (p ? { ...p, progress } : p)),
      });
      await upsertSmsLogs(final);
      const cost = final.reduce((a, l) => a + l.cost, 0);
      if (backend === 'local') await updateInstitute({ smsBalance: Math.round(Math.max(0, institute.smsBalance - cost) * 100) / 100 });
      toast(`${final.filter((l) => l.status === 'Delivered').length} delivered, ${final.filter((l) => l.status === 'Failed').length} failed${backend === 'local' ? ' (simulated gateway)' : ''}`, 'success');
    } catch (err) {
      toast(`SMS dispatch failed: ${(err as Error).message}`, 'error');
    }
  };

  const checkBalance = async (): Promise<void> => {
    if (backend === 'server') {
      try {
        const res = await fetch(`${baseUrl.replace(/\/$/, '')}/sms/balance`);
        const data = (await res.json()) as { balance?: number | null; source?: string; error?: string };
        if (data.balance === null || data.balance === undefined) throw new Error(data.error || 'Gateway did not return a balance');
        setBalanceInfo({ value: data.balance, source: data.source || 'gateway', at: nowIso() });
      } catch (err) {
        toast(`Balance check failed: ${(err as Error).message}`, 'error');
      }
    } else {
      setBalanceInfo({ value: institute.smsBalance, source: 'local ledger', at: nowIso() });
      toast('Local mode: balance is tracked in the local ledger as simulated SMS are sent. Connect the API server with real credentials for live balance.', 'info');
    }
  };

  const sendingList = sending?.logs ?? [];

  return (
    <div className="space-y-5">
      <Card
        title="Merit list"
        subtitle="Scanned sheets are graded against the active exam's answer key and ranked automatically. Student details are linked by roll number."
        icon={<Award className="w-4 h-4" />}
        actions={
          <>
            <select className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-semibold" value={effectiveExamId} onChange={(e) => { setExamId(e.target.value); setActiveExam(e.target.value); }}>
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <Button variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={exportCsv} disabled={!results.length}>
              Export Merit List to CSV
            </Button>
            <Button variant="secondary" icon={<IdCard className="w-3.5 h-3.5" />} onClick={() => setShowCards(true)} disabled={!results.length}>
              Download All Result Cards (PDF Print View)
            </Button>
            <Button icon={<MessageSquareText className="w-3.5 h-3.5" />} onClick={() => setConfirmSms(true)} disabled={!smsTargets.length}>
              Send Bulk Result SMS to All Guardians
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { l: 'Candidates graded', v: stats.n, icon: <Users className="w-4 h-4" /> },
            { l: 'Highest score', v: stats.n ? `${stats.high} / ${results[0]?.maxScore}` : '—', icon: <Award className="w-4 h-4" /> },
            { l: 'Average', v: stats.n ? `${stats.avg.toFixed(1)}%` : '—', icon: <Zap className="w-4 h-4" /> },
            { l: 'Pass rate (≥ 33%)', v: stats.n ? `${Math.round((stats.pass / stats.n) * 100)}%` : '—', icon: <CheckCircle2 className="w-4 h-4" /> },
          ].map((m) => (
            <div key={m.l} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex items-center gap-3">
              <span className="p-2 rounded-lg bg-white border border-slate-200 text-indigo-600">{m.icon}</span>
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">{m.l}</div>
                <div className="text-lg font-black text-slate-900">{m.v}</div>
              </div>
            </div>
          ))}
        </div>
        {unlinked.length > 0 && (
          <div className="mt-3 flex items-center justify-between gap-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {unlinked.length} result(s) have no matching student in the roster – names and guardian phones cannot be auto-filled.
            </span>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('students')}>
              Manage students
            </Button>
          </div>
        )}
      </Card>

      <Card title={`Ranking – ${exam?.name ?? 'no exam'}`} subtitle={exam ? `${exam.mode} · ${exam.setMarking ? 'points & negative marking configured per set' : `+${exam.marking.marksPerCorrect} / −${exam.marking.negativePerWrong} per question`} · ${formatDate(exam.examDate)}` : ''} bodyClassName="p-0" actions={results.length ? <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5" />} onClick={() => void clearResults(effectiveExamId)}>Clear results</Button> : undefined}>
        {results.length === 0 ? (
          <EmptyState
            icon={<Award className="w-5 h-5" />}
            title="No graded sheets for this exam yet"
            description="Scan OMR sheets (upload, webcam or sample) – each graded sheet is pushed here automatically with score, GPA and merit position."
            action={
              <Button onClick={() => onNavigate('scanner')} icon={<Send className="w-4 h-4" />}>
                Open OMR scanner
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left px-5 py-2.5 font-bold">Merit</th>
                  <th className="text-left px-5 py-2.5 font-bold">Roll</th>
                  <th className="text-left px-5 py-2.5 font-bold">Student</th>
                  <th className="text-left px-5 py-2.5 font-bold">Class / batch</th>
                  <th className="text-left px-5 py-2.5 font-bold">Guardian phone</th>
                  <th className="text-center px-3 py-2.5 font-bold">Set</th>
                  <th className="text-center px-3 py-2.5 font-bold">C / W / B / D</th>
                  <th className="text-right px-3 py-2.5 font-bold">Score</th>
                  <th className="text-right px-3 py-2.5 font-bold">GPA</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => {
                  const s = r.roll ? studentByRoll.get(r.roll) : undefined;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2">
                        <span className={cn('inline-flex w-7 h-7 items-center justify-center rounded-lg font-black', r.meritPosition === 1 ? 'bg-amber-100 text-amber-700' : r.meritPosition === 2 ? 'bg-slate-200 text-slate-700' : r.meritPosition === 3 ? 'bg-orange-100 text-orange-700' : 'bg-slate-50 text-slate-600 border border-slate-200')}>
                          {r.meritPosition ?? '—'}
                        </span>
                      </td>
                      <td className="px-5 py-2 font-mono font-bold text-slate-900">{r.roll || '—'}</td>
                      <td className="px-5 py-2 text-slate-900 font-semibold">
                        {s?.name || <span className="text-amber-700 font-normal">Unlinked roll</span>}
                        {s?.isSample && <Badge tone="slate" className="ml-2">Sample</Badge>}
                      </td>
                      <td className="px-5 py-2 text-slate-600">{s?.className || '—'}</td>
                      <td className="px-5 py-2 font-mono text-slate-700">{s?.guardianPhone || '—'}</td>
                      <td className="px-3 py-2 text-center font-bold">{r.set || '—'}</td>
                      <td className="px-3 py-2 text-center font-mono">
                        <span className="text-emerald-600">{r.correct}</span> / <span className="text-rose-600">{r.wrong}</span> / <span className="text-amber-600">{r.blank}</span> / <span className="text-orange-600">{r.double}</span>
                      </td>
                      <td className="px-3 py-2 text-right font-black text-slate-900">{r.score} <span className="text-slate-400 font-semibold">/ {r.maxScore}</span></td>
                      <td className="px-3 py-2 text-right font-bold text-indigo-700">{r.gpa.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">
                        <button type="button" onClick={() => void deleteResult(r.id)} className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete result">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5" title="Guardian SMS" subtitle={`${smsTargets.length} of ${results.length} result(s) have a linked student with a valid Bangladeshi mobile number`} icon={<MessageSquareText className="w-4 h-4" />}>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-purple-50 text-purple-600"><Wallet className="w-4 h-4" /></span>
                <div>
                  <div className="text-[10.5px] font-bold uppercase text-slate-500">SMS balance</div>
                  <div className="text-base font-black text-slate-900">{balanceInfo ? `${balanceInfo.value?.toFixed(2) ?? '—'} BDT` : `${institute.smsBalance.toFixed(2)} BDT`}</div>
                </div>
              </div>
              <div className="text-right">
                <Button size="sm" variant="secondary" onClick={() => void checkBalance()}>
                  Check balance
                </Button>
                {balanceInfo && <div className="text-[10px] text-slate-500 mt-1">{balanceInfo.source} · {formatDateTime(balanceInfo.at)}</div>}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Template ({institute.sms.language === 'bn' ? 'Bangla Unicode' : 'English'}) · {institute.sms.gateway === 'bulksmsbd' ? 'BulkSMSBD' : 'SSL Wireless'}</span>
                <Badge tone="slate">{backend === 'local' ? 'Simulated in local mode' : 'Live via server'}</Badge>
              </div>
              <p className="mt-2 text-slate-600 whitespace-pre-wrap leading-relaxed">{sampleBody || 'No linked results yet.'}</p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>{sampleBody ? `${countSegments(sampleBody, institute.sms.language)} SMS segment(s) · ≈ ${(countSegments(sampleBody, institute.sms.language) * SMS_RATE_BDT).toFixed(2)} BDT each` : ''}</span>
                <Button size="sm" variant="ghost" onClick={() => onNavigate('dashboard')}>
                  Edit template in settings
                </Button>
              </div>
            </div>
            <Button className="w-full" icon={<Send className="w-4 h-4" />} onClick={() => setConfirmSms(true)} disabled={!smsTargets.length}>
              Send Bulk Result SMS to All Guardians ({smsTargets.length})
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-7" title="SMS delivery log" subtitle="Real-time status per recipient – Sent, Delivered or Failed" icon={<Phone className="w-4 h-4" />} bodyClassName="p-0">
          {smsLogs.length === 0 ? (
            <div className="p-5 text-xs text-slate-500">No SMS sent for this exam yet.</div>
          ) : (
            <div className="max-h-[380px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 sticky top-0">
                  <tr>
                    <th className="text-left px-5 py-2 font-bold">Time</th>
                    <th className="text-left px-5 py-2 font-bold">Student</th>
                    <th className="text-left px-5 py-2 font-bold">Recipient</th>
                    <th className="text-left px-3 py-2 font-bold">Status</th>
                    <th className="text-right px-3 py-2 font-bold">Seg.</th>
                    <th className="text-right px-5 py-2 font-bold">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {smsLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2 text-slate-500 whitespace-nowrap">{formatDateTime(l.updatedAt)}</td>
                      <td className="px-5 py-2 text-slate-800">{l.studentName} <span className="text-slate-400 font-mono">{l.roll}</span></td>
                      <td className="px-5 py-2 font-mono text-slate-700">{l.recipient}</td>
                      <td className="px-3 py-2">
                        <Badge tone={SMS_TONE[l.status]}>
                          {l.status === 'Delivered' ? <CheckCircle2 className="w-3 h-3" /> : l.status === 'Failed' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {l.status}
                          {l.simulated && <span className="opacity-70 normal-case font-semibold">· sim</span>}
                        </Badge>
                        {l.error && <div className="text-[10px] text-rose-600 mt-0.5">{l.error}</div>}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{l.segments}</td>
                      <td className="px-5 py-2 text-right font-mono">{l.cost.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {showCards && exam && <ResultCardsPrint exam={exam} institute={institute} results={results} students={db.students} onClose={() => setShowCards(false)} />}

      <Modal
        open={confirmSms}
        onClose={() => setConfirmSms(false)}
        title="Send result SMS to all guardians?"
        subtitle={`${institute.sms.gateway === 'bulksmsbd' ? 'BulkSMSBD' : 'SSL Wireless'} · ${institute.sms.language === 'bn' ? 'Bangla Unicode' : 'English'} template`}
        icon={<MessageSquareText className="w-4 h-4" />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmSms(false)}>
              Cancel
            </Button>
            <Button onClick={() => void doSendSms()} icon={<Send className="w-4 h-4" />}>
              Send {smsTargets.length} SMS
            </Button>
          </>
        }
      >
        <div className="p-5 space-y-3 text-xs">
          {backend === 'local' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 flex gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              Local mode: no SMS gateway is connected. Messages will be queued, marked Sent/Delivered or Failed by the simulator, logged, and deducted from the local balance ledger – nothing is sent to real phones.
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3"><div className="text-[10.5px] font-bold uppercase text-slate-500">Recipients</div><div className="text-lg font-black">{smsTargets.length}</div></div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3"><div className="text-[10.5px] font-bold uppercase text-slate-500">Est. segments</div><div className="text-lg font-black">{smsTargets.length * (sampleBody ? countSegments(sampleBody, institute.sms.language) : 1)}</div></div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3"><div className="text-[10.5px] font-bold uppercase text-slate-500">Est. cost</div><div className="text-lg font-black">{(smsTargets.length * (sampleBody ? countSegments(sampleBody, institute.sms.language) : 1) * SMS_RATE_BDT).toFixed(2)} BDT</div></div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="font-bold text-slate-800 mb-1">Message preview</div>
            <p className="text-slate-600 whitespace-pre-wrap">{sampleBody}</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!sending}
        onClose={() => setSending(null)}
        title="Sending result SMS…"
        subtitle={sending ? `${sending.progress.done} of ${sending.progress.total} processed · ${sending.progress.delivered} delivered · ${sending.progress.failed} failed` : ''}
        icon={<Zap className="w-4 h-4" />}
        footer={
          sending && sending.progress.done >= sending.progress.total ? (
            <Button onClick={() => setSending(null)}>Done</Button>
          ) : (
            <span className="text-xs text-slate-500">Delivery reports update in real time…</span>
          )
        }
      >
        <div className="p-5">
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-indigo-600 transition-all" style={{ width: `${sending ? (sending.progress.done / Math.max(1, sending.progress.total)) * 100 : 0}%` }} />
          </div>
          <div className="mt-3 max-h-[320px] overflow-y-auto divide-y divide-slate-100">
            {sendingList.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-800">{l.studentName}</div>
                  <div className="font-mono text-slate-500">{l.recipient}</div>
                </div>
                <Badge tone={SMS_TONE[l.status]}>
                  {l.status === 'Queued' ? <Clock className="w-3 h-3" /> : l.status === 'Sent' ? <Send className="w-3 h-3" /> : l.status === 'Delivered' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {l.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
