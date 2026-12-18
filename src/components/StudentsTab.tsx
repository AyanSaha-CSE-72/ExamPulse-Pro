import React, { useMemo, useRef, useState } from 'react';
import { Upload, Download, Plus, Trash2, Users, AlertTriangle, Search, FileSpreadsheet, ScanLine, CheckCircle2, RefreshCw } from 'lucide-react';
import readXlsxFile from 'read-excel-file/browser';
import type { Student } from '../types/exam';
import { useAppData } from '../services/AppDataProvider';
import { Badge, Button, Card, EmptyState, Field, inputClass } from './ui';
import { downloadTextFile, isValidBdPhone, normalizeBdPhone, nowIso, parseCsv, toCsv, uid } from '../utils/helpers';
import { SAMPLE_CSV } from '../services/seed';
import { cn } from '../utils/cn';

interface PreviewRow {
  roll: string;
  name: string;
  className: string;
  phone: string;
  status: 'ok' | 'update' | 'invalid' | 'duplicate';
  reason?: string;
}

const STATUS_TONE: Record<PreviewRow['status'], 'green' | 'blue' | 'red' | 'amber'> = { ok: 'green', update: 'blue', invalid: 'red', duplicate: 'amber' };
const STATUS_LABEL: Record<PreviewRow['status'], string> = { ok: 'Will import', update: 'Update existing', invalid: 'Invalid', duplicate: 'Duplicate' };

export const StudentsTab: React.FC = () => {
  const { db, institute, importStudents, removeStudent, clearSampleStudents, clearAllStudents, toast } = useAppData();
  const results = db.omr_results;
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ roll: '', name: '', className: '', phone: '' });
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const students = useMemo(() => [...db.students].sort((a, b) => a.roll.localeCompare(b.roll)), [db.students]);
  const filtered = useMemo(
    () => students.filter((s) => !query || [s.roll, s.name, s.className, s.guardianPhone].some((v) => v.toLowerCase().includes(query.toLowerCase()))),
    [students, query],
  );
  const scannedRolls = useMemo(() => new Set(results.map((r) => r.roll)), [results]);
  const validPhones = students.filter((s) => isValidBdPhone(s.guardianPhone)).length;

  const downloadTemplate = (): void => {
    downloadTextFile(`students_template_${institute.eiin || 'institute'}.csv`, toCsv(SAMPLE_CSV));
    toast('Sample CSV template downloaded – columns: Roll, Student Name, Class/Batch, Guardian Phone (01XXXXXXXXX)', 'success');
  };

  const handleFile = async (file: File): Promise<void> => {
    setFileName(file.name);
    try {
      let rows: string[][] = [];
      if (/\.xlsx?$/i.test(file.name)) {
        const data = (await readXlsxFile(file)) as unknown as Array<Array<unknown>>;
        rows = data.map((r) => r.map((c) => String(c ?? '').trim()));
      } else {
        rows = parseCsv(await file.text());
      }
      if (!rows.length) throw new Error('The file is empty');
      const header = rows[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
      const idx = (names: string[]): number => header.findIndex((h) => names.some((n) => h.includes(n)));
      const detected = { roll: idx(['roll']), name: idx(['studentname', 'fullname', 'name']), cls: idx(['class', 'batch', 'section']), phone: idx(['phone', 'mobile', 'guardian', 'contact']) };
      const hasHeader = detected.roll >= 0 || detected.name >= 0;
      const dataRows = hasHeader ? rows.slice(1) : rows;
      const cols = hasHeader ? detected : { roll: 0, name: 1, cls: 2, phone: 3 };
      const existing = new Set(students.map((s) => s.roll));
      const seen = new Set<string>();
      const rowsOut: PreviewRow[] = dataRows
        .filter((r) => r.some((c) => c))
        .map((r) => {
          const roll = (r[cols.roll] ?? '').trim();
          const name = (r[cols.name] ?? '').trim();
          const className = (r[cols.cls] ?? '').trim();
          const phone = normalizeBdPhone(r[cols.phone] ?? '');
          let status: PreviewRow['status'] = 'ok';
          let reason: string | undefined;
          if (!roll || !name) {
            status = 'invalid';
            reason = 'Roll or student name is missing';
          } else if (!isValidBdPhone(phone)) {
            status = 'invalid';
            reason = `Guardian phone must be a Bangladeshi mobile (01XXXXXXXXX) – got "${r[cols.phone] ?? ''}"`;
          } else if (seen.has(roll)) {
            status = 'duplicate';
            reason = 'Duplicate roll inside this file';
          } else if (existing.has(roll)) {
            status = 'update';
            reason = 'Roll already in roster – name/class/phone will be updated';
          }
          seen.add(roll);
          return { roll, name, className, phone, status, reason };
        });
      setPreview(rowsOut);
      const bad = rowsOut.filter((r) => r.status === 'invalid').length;
      toast(`${rowsOut.length} row(s) read from ${file.name}${bad ? ` – ${bad} invalid` : ''}`, bad ? 'info' : 'success');
    } catch (err) {
      setPreview(null);
      toast(`Could not read ${file.name}: ${(err as Error).message}`, 'error');
    }
  };

  const confirmImport = async (): Promise<void> => {
    if (!preview) return;
    const rows = preview.filter((p) => p.status === 'ok' || p.status === 'update');
    const list: Student[] = rows.map((p) => {
      const existing = db.students.find((s) => s.roll === p.roll);
      return existing
        ? { ...existing, name: p.name, className: p.className || existing.className, guardianPhone: p.phone }
        : { id: uid('stu'), instituteId: institute.id, roll: p.roll, name: p.name, className: p.className, guardianPhone: p.phone, createdAt: nowIso() };
    });
    await importStudents(list);
    toast(`${list.length} student(s) saved – rolls now auto-link to scanned OMR results`, 'success');
    setPreview(null);
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const addSingle = async (): Promise<void> => {
    const roll = form.roll.trim();
    const name = form.name.trim();
    const phone = normalizeBdPhone(form.phone);
    if (!roll || !name) return toast('Roll and name are required.', 'error');
    if (!isValidBdPhone(phone)) return toast('Guardian phone must be an 11-digit Bangladeshi mobile starting with 013–019.', 'error');
    const existing = db.students.find((s) => s.roll === roll);
    await importStudents([
      existing
        ? { ...existing, name, className: form.className.trim() || existing.className, guardianPhone: phone }
        : { id: uid('stu'), instituteId: institute.id, roll, name, className: form.className.trim(), guardianPhone: phone, createdAt: nowIso() },
    ]);
    toast(existing ? 'Student updated' : 'Student added', 'success');
    setForm({ roll: '', name: '', className: '', phone: '' });
    setShowAdd(false);
  };

  const importable = preview ? preview.filter((p) => p.status === 'ok' || p.status === 'update').length : 0;

  return (
    <div className="space-y-5">
      <Card
        title="Students & bulk data"
        subtitle="Upload a CSV or Excel roster (Roll, Student Name, Class/Batch, Guardian Phone). Scanned OMR sheets are linked to students automatically by roll number."
        icon={<Users className="w-4 h-4" />}
        actions={
          <>
            <Button variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={downloadTemplate}>
              Download sample CSV
            </Button>
            <Button variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setShowAdd((v) => !v)}>
              Add student
            </Button>
            <Button icon={<Upload className="w-3.5 h-3.5" />} onClick={() => fileRef.current?.click()}>
              Import CSV / Excel
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
            />
          </>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Students in roster', value: students.length, tone: 'text-slate-900' },
            { label: 'Valid guardian phones', value: `${validPhones} / ${students.length}`, tone: validPhones === students.length ? 'text-emerald-600' : 'text-amber-600' },
            { label: 'Linked to scanned sheets', value: students.filter((s) => scannedRolls.has(s.roll)).length, tone: 'text-indigo-600' },
            { label: 'Sample records', value: students.filter((s) => s.isSample).length, tone: 'text-slate-500' },
          ].map((m) => (
            <div key={m.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">{m.label}</div>
              <div className={cn('text-xl font-black mt-1', m.tone)}>{m.value}</div>
            </div>
          ))}
        </div>

        {showAdd && (
          <div className="mt-4 p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
            <Field label="Roll">
              <input className={inputClass} value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} placeholder="100913" />
            </Field>
            <Field label="Student name">
              <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Fahim Chowdhury" />
            </Field>
            <Field label="Class / batch">
              <input className={inputClass} value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} placeholder="HSC 2026 - Science" />
            </Field>
            <Field label="Guardian phone (01XXXXXXXXX)">
              <input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01712345678" />
            </Field>
            <div className="flex gap-2">
              <Button onClick={() => void addSingle()} icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                Save
              </Button>
              <Button variant="ghost" onClick={() => setShowAdd(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {preview && (
          <div className="mt-4 rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 border-b border-slate-200">
              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                Import preview – {fileName}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
                  Discard
                </Button>
                <Button size="sm" disabled={!importable} onClick={() => void confirmImport()} icon={<Upload className="w-3.5 h-3.5" />}>
                  Import {importable} valid row(s)
                </Button>
              </div>
            </div>
            <div className="max-h-[320px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-2 font-bold">Roll</th>
                    <th className="text-left px-4 py-2 font-bold">Student name</th>
                    <th className="text-left px-4 py-2 font-bold">Class / batch</th>
                    <th className="text-left px-4 py-2 font-bold">Guardian phone</th>
                    <th className="text-left px-4 py-2 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.slice(0, 200).map((p, i) => (
                    <tr key={i} className="hover:bg-slate-50/60">
                      <td className="px-4 py-1.5 font-mono text-slate-800">{p.roll || '—'}</td>
                      <td className="px-4 py-1.5 text-slate-800">{p.name || '—'}</td>
                      <td className="px-4 py-1.5 text-slate-600">{p.className || '—'}</td>
                      <td className="px-4 py-1.5 font-mono text-slate-700">{p.phone}</td>
                      <td className="px-4 py-1.5">
                        <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                        {p.reason && <div className="text-[10.5px] text-slate-500 mt-0.5">{p.reason}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <Card
        title="Roster"
        subtitle={`${filtered.length} of ${students.length} student(s)`}
        icon={<Users className="w-4 h-4" />}
        actions={
          <>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input className={inputClass + ' pl-8 !w-56'} placeholder="Search roll, name, class, phone" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {students.some((s) => s.isSample) && (
              <Button variant="secondary" size="sm" onClick={() => void clearSampleStudents()}>
                Remove sample data
              </Button>
            )}
            {!confirmClear ? (
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)} disabled={!students.length}>
                Clear all
              </Button>
            ) : (
              <Button variant="danger" size="sm" onClick={() => { void clearAllStudents(); setConfirmClear(false); }}>
                Confirm clear all
              </Button>
            )}
          </>
        }
        bodyClassName="p-0"
      >
        {students.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="No students yet"
            description="Import a CSV/Excel roster or add students one by one. Guardian phone numbers must be Bangladeshi mobiles (01XXXXXXXXX)."
            action={
              <div className="flex gap-2">
                <Button variant="secondary" icon={<Download className="w-4 h-4" />} onClick={downloadTemplate}>
                  Sample CSV
                </Button>
                <Button icon={<Upload className="w-4 h-4" />} onClick={() => fileRef.current?.click()}>
                  Import file
                </Button>
              </div>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left px-5 py-2.5 font-bold">Roll</th>
                  <th className="text-left px-5 py-2.5 font-bold">Student name</th>
                  <th className="text-left px-5 py-2.5 font-bold">Class / batch</th>
                  <th className="text-left px-5 py-2.5 font-bold">Guardian phone</th>
                  <th className="text-left px-5 py-2.5 font-bold">OMR linked</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const valid = isValidBdPhone(s.guardianPhone);
                  const linked = scannedRolls.has(s.roll);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2 font-mono font-bold text-slate-900">{s.roll}</td>
                      <td className="px-5 py-2 text-slate-800">
                        {s.name}
                        {s.isSample && <Badge tone="slate" className="ml-2">Sample</Badge>}
                      </td>
                      <td className="px-5 py-2 text-slate-600">{s.className || '—'}</td>
                      <td className="px-5 py-2 font-mono text-slate-700">
                        <span className={cn(valid ? '' : 'text-rose-600 font-bold')}>{s.guardianPhone}</span>
                        {!valid && <AlertTriangle className="w-3.5 h-3.5 inline ml-1 text-rose-500" />}
                      </td>
                      <td className="px-5 py-2">
                        {linked ? (
                          <Badge tone="green"><ScanLine className="w-3 h-3" /> Scanned</Badge>
                        ) : (
                          <span className="text-slate-400">Not yet</span>
                        )}
                      </td>
                      <td className="px-5 py-2 text-right">
                        <button type="button" onClick={() => void removeStudent(s.id)} className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer" title="Remove student">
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

      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <RefreshCw className="w-3 h-3" />
        Linking rule: a scanned sheet's 6-digit roll number is matched to the roster; the student's name, class and guardian phone auto-populate in the Merit List and Result Cards.
      </div>
    </div>
  );
};
