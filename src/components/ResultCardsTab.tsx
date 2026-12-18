import React, { useMemo, useState } from 'react';
import { Printer, IdCard, Search, Users, Award, TrendingUp, MessageSquareText } from 'lucide-react';
import type { OMRScanResult, TabId } from '../types/exam';
import { useAppData } from '../services/AppDataProvider';
import { Button, Card, EmptyState } from './ui';
import { ResultCard, ResultCardsPrint } from './ResultCardsPrint';
import { inputClass } from './ui';

export const ResultCardsTab: React.FC<{ onNavigate: (tab: TabId) => void }> = ({ onNavigate }) => {
  const { db, institute, activeExamId, setActiveExam } = useAppData();
  const [examId, setExamId] = useState<string>(activeExamId || '');
  const [query, setQuery] = useState('');
  const [printIds, setPrintIds] = useState<string[] | null>(null);

  const exam = db.exams.find((e) => e.id === examId) || db.exams[0];
  const effectiveExamId = exam?.id || '';
  const results = useMemo(
    () => db.omr_results.filter((r) => r.examId === effectiveExamId).sort((a, b) => (a.meritPosition ?? 9999) - (b.meritPosition ?? 9999) || b.percent - a.percent),
    [db.omr_results, effectiveExamId],
  );
  const byRoll = useMemo(() => new Map(db.students.map((s) => [s.roll, s])), [db.students]);
  const q = query.trim().toLowerCase();
  const filtered = q ? results.filter((r) => [r.roll, byRoll.get(r.roll || '')?.name, byRoll.get(r.roll || '')?.className].some((v) => (v || '').toLowerCase().includes(q))) : results;

  const stats = useMemo(() => {
    if (!results.length) return { n: 0, top: null as OMRScanResult | null, avg: 0, pass: 0 };
    const top = results[0];
    const avg = results.reduce((a, r) => a + r.percent, 0) / results.length;
    return { n: results.length, top, avg, pass: results.filter((r) => r.percent >= 33).length };
  }, [results]);

  const toPrint = printIds === null ? [] : printIds.length === 0 ? results : results.filter((r) => printIds.includes(r.id));

  return (
    <div className="space-y-5">
      <Card
        title="Result cards"
        subtitle="Every scanned sheet is saved here instantly. Cards show the student's exact score, breakdown, GPA and merit position, with guardian details auto-filled from the roster."
        icon={<IdCard className="w-4 h-4" />}
        actions={
          <>
            <select className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-semibold" value={effectiveExamId} onChange={(e) => { setExamId(e.target.value); setActiveExam(e.target.value); }}>
              {db.exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <Button variant="secondary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => setPrintIds([])} disabled={!results.length}>
              Print all cards (PDF)
            </Button>
            <Button variant="secondary" icon={<MessageSquareText className="w-3.5 h-3.5" />} onClick={() => onNavigate('merit-list')} disabled={!results.length}>
              Send guardian SMS
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { l: 'Result cards', v: stats.n, icon: <IdCard className="w-4 h-4" /> },
            { l: 'Top score', v: stats.top ? `${stats.top.score} / ${stats.top.maxScore}` : '—', icon: <Award className="w-4 h-4" /> },
            { l: 'Average', v: stats.n ? `${stats.avg.toFixed(1)}%` : '—', icon: <TrendingUp className="w-4 h-4" /> },
            { l: 'Pass rate (≥ 33%)', v: stats.n ? `${Math.round((stats.pass / stats.n) * 100)}%` : '—', icon: <Users className="w-4 h-4" /> },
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
        <div className="mt-3 relative max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input className={inputClass + ' pl-8'} placeholder="Search roll, name or class" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </Card>

      {results.length === 0 ? (
        <Card>
          <EmptyState
            icon={<IdCard className="w-5 h-5" />}
            title="No result cards yet for this exam"
            description="Scan answer sheets in the OMR Scanner – each graded sheet appears here automatically."
            action={
              <Button onClick={() => onNavigate('scanner')} icon={<Printer className="w-4 h-4" />}>
                Open OMR Scanner
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((r) => (
            <ResultCard
              key={r.id}
              exam={exam as NonNullable<typeof exam>}
              institute={institute}
              result={r}
              student={byRoll.get(r.roll || '')}
              footer={
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">Scanned {new Date(r.scannedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <Button size="sm" variant="secondary" icon={<Printer className="w-3 h-3" />} onClick={() => setPrintIds([r.id])}>
                    Print this card
                  </Button>
                </div>
              }
            />
          ))}
          {filtered.length === 0 && <div className="text-xs text-slate-500 lg:col-span-2 text-center py-6">No cards match “{query}”.</div>}
        </div>
      )}

      {exam && printIds !== null && <ResultCardsPrint exam={exam} institute={institute} results={toPrint} students={db.students} onClose={() => setPrintIds(null)} />}
    </div>
  );
};
