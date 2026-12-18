import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Exam, Institute, OMRScanResult, SmsLog, Student } from '../types/exam';
import {
  COLLECTIONS,
  EMPTY_DB,
  detectGateway,
  createServerGateway,
  createLocalGateway,
  checkServer,
  readLocalDb,
  ACTIVE_EXAM_KEY,
  API_BASE_KEY,
  DEFAULT_API_BASE,
  type BackendMode,
  type DbShape,
  type Gateway,
} from './gateway';
import { defaultInstitute, sampleStudents, seedExams } from './seed';
import { nowIso } from '../utils/helpers';

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppDataValue {
  ready: boolean;
  backend: BackendMode | 'checking';
  baseUrl: string;
  db: DbShape;
  institute: Institute;
  activeExam: Exam | undefined;
  activeExamId: string | null;
  setActiveExam: (id: string | null) => void;
  saveExam: (exam: Exam) => Promise<void>;
  deleteExam: (id: string) => Promise<void>;
  importStudents: (list: Student[]) => Promise<void>;
  removeStudent: (id: string) => Promise<void>;
  clearSampleStudents: () => Promise<void>;
  clearAllStudents: () => Promise<void>;
  saveResult: (result: OMRScanResult) => Promise<void>;
  deleteResult: (id: string) => Promise<void>;
  clearResults: (examId: string) => Promise<void>;
  updateInstitute: (patch: Partial<Institute>) => Promise<void>;
  upsertSmsLogs: (logs: SmsLog[]) => Promise<void>;
  connectServer: (url: string) => Promise<{ ok: boolean; message: string }>;
  disconnectServer: () => Promise<void>;
  pushLocalToServer: () => Promise<void>;
  toast: (message: string, tone?: ToastMessage['tone']) => void;
}

const AppDataContext = createContext<AppDataValue | null>(null);

const upsert = <T extends { id: string }>(list: T[], item: T): T[] => {
  const idx = list.findIndex((i) => i.id === item.id);
  if (idx === -1) return [...list, item];
  const next = [...list];
  next[idx] = item;
  return next;
};

const withPositions = (results: OMRScanResult[], examId: string): OMRScanResult[] => {
  const scoped = results.filter((r) => r.examId === examId);
  // Rank by percentage so sets with different points-per-correct stay comparable, then raw score.
  const sorted = [...scoped].sort((a, b) => b.percent - a.percent || b.score - a.score || a.wrong - b.wrong || (a.roll || '').localeCompare(b.roll || ''));
  const position = new Map(sorted.map((r, i) => [r.id, i + 1]));
  return results.map((r) => (r.examId === examId && r.meritPosition !== position.get(r.id) ? { ...r, meritPosition: position.get(r.id) ?? null } : r));
};

export function AppDataProvider({ children }: { children: ReactNode }) {
  const gwRef = useRef<Gateway | null>(null);
  const dbRef = useRef<DbShape>(EMPTY_DB);
  const [db, setDb] = useState<DbShape>(EMPTY_DB);
  const [backend, setBackend] = useState<BackendMode | 'checking'>('checking');
  const [baseUrl, setBaseUrl] = useState(DEFAULT_API_BASE);
  const [activeExamId, setActiveExamIdState] = useState<string | null>(() => localStorage.getItem(ACTIVE_EXAM_KEY));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const commit = useCallback(
    (next: DbShape, persist: (gw: Gateway) => Promise<void>) => {
      dbRef.current = next;
      setDb(next);
      const gw = gwRef.current;
      if (gw) persist(gw).catch((err: Error) => toast(`Could not save changes: ${err.message}`, 'error'));
    },
    [toast],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const gw = await detectGateway();
      if (!alive) return;
      let loaded: DbShape = EMPTY_DB;
      try {
        const entries = await Promise.all(COLLECTIONS.map((c) => gw.list(c).then((items) => [c, items] as const)));
        loaded = Object.fromEntries(entries) as unknown as DbShape;
      } catch {
        loaded = readLocalDb();
      }
      // Seed demo data on first run
      if (!loaded.institutes.length) loaded = { ...loaded, institutes: [defaultInstitute()] };
      if (!loaded.exams.length) loaded = { ...loaded, exams: seedExams(loaded.institutes[0].id) };
      if (!loaded.students.length) loaded = { ...loaded, students: sampleStudents(loaded.institutes[0].id) };
      gwRef.current = gw;
      dbRef.current = loaded;
      setBackend(gw.mode);
      setBaseUrl(gw.baseUrl || localStorage.getItem(API_BASE_KEY) || DEFAULT_API_BASE);
      setDb(loaded);
      const active = localStorage.getItem(ACTIVE_EXAM_KEY);
      if (!active || !loaded.exams.some((e) => e.id === active)) {
        const first = loaded.exams[0]?.id || null;
        localStorage.setItem(ACTIVE_EXAM_KEY, first || '');
        setActiveExamIdState(first);
      }
      await gw.pushAll(loaded).catch(() => undefined);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const setActiveExam = useCallback((id: string | null) => {
    localStorage.setItem(ACTIVE_EXAM_KEY, id || '');
    setActiveExamIdState(id);
  }, []);

  const saveExam = useCallback(
    async (exam: Exam) => {
      const next = { ...dbRef.current, exams: upsert(dbRef.current.exams, exam) };
      commit(next, (gw) => gw.upsertMany('exams', [exam]));
      if (!localStorage.getItem(ACTIVE_EXAM_KEY)) setActiveExam(exam.id);
    },
    [commit, setActiveExam],
  );

  const deleteExam = useCallback(
    async (id: string) => {
      const cur = dbRef.current;
      const next = { ...cur, exams: cur.exams.filter((e) => e.id !== id), omr_results: cur.omr_results.filter((r) => r.examId !== id) };
      commit(next, async (gw) => {
        await gw.remove('exams', id);
        for (const r of cur.omr_results.filter((r) => r.examId === id)) await gw.remove('omr_results', r.id);
      });
      if (activeExamId === id) setActiveExam(next.exams[0]?.id || null);
    },
    [commit, activeExamId, setActiveExam],
  );

  const importStudents = useCallback(
    async (list: Student[]) => {
      if (!list.length) return;
      const cur = dbRef.current;
      const map = new Map(cur.students.map((s) => [s.id, s]));
      list.forEach((s) => map.set(s.id, s));
      commit({ ...cur, students: [...map.values()] }, (gw) => gw.upsertMany('students', list));
    },
    [commit],
  );

  const removeStudent = useCallback(
    async (id: string) => {
      const cur = dbRef.current;
      commit({ ...cur, students: cur.students.filter((s) => s.id !== id) }, (gw) => gw.remove('students', id));
    },
    [commit],
  );

  const clearSampleStudents = useCallback(async () => {
    const cur = dbRef.current;
    const keep = cur.students.filter((s) => !s.isSample);
    commit({ ...cur, students: keep }, async (gw) => {
      for (const s of cur.students.filter((x) => x.isSample)) await gw.remove('students', s.id);
    });
    toast(`${cur.students.length - keep.length} sample students removed`, 'info');
  }, [commit, toast]);

  const clearAllStudents = useCallback(async () => {
    const cur = dbRef.current;
    commit({ ...cur, students: [] }, async (gw) => {
      for (const s of cur.students) await gw.remove('students', s.id);
    });
    toast('All students removed', 'info');
  }, [commit, toast]);

  const saveResult = useCallback(
    async (result: OMRScanResult) => {
      const cur = dbRef.current;
      const merged = withPositions(upsert(cur.omr_results, result), result.examId || '');
      const changed = merged.filter((r, i) => r !== cur.omr_results[i]);
      commit({ ...cur, omr_results: merged }, (gw) => gw.upsertMany('omr_results', changed));
    },
    [commit],
  );

  const deleteResult = useCallback(
    async (id: string) => {
      const cur = dbRef.current;
      const target = cur.omr_results.find((r) => r.id === id);
      const remaining = cur.omr_results.filter((r) => r.id !== id);
      const merged = target ? withPositions(remaining, target.examId || '') : remaining;
      const changed = merged.filter((r, i) => r !== remaining[i]);
      commit({ ...cur, omr_results: merged }, async (gw) => {
        await gw.remove('omr_results', id);
        if (changed.length) await gw.upsertMany('omr_results', changed);
      });
    },
    [commit],
  );

  const clearResults = useCallback(
    async (examId: string) => {
      const cur = dbRef.current;
      const removed = cur.omr_results.filter((r) => r.examId === examId);
      commit({ ...cur, omr_results: cur.omr_results.filter((r) => r.examId !== examId) }, async (gw) => {
        for (const r of removed) await gw.remove('omr_results', r.id);
      });
      toast(`${removed.length} result(s) cleared`, 'info');
    },
    [commit, toast],
  );

  const updateInstitute = useCallback(
    async (patch: Partial<Institute>) => {
      const cur = dbRef.current;
      const inst = cur.institutes[0] || { ...defaultInstitute(), ...patch };
      const updated = { ...inst, ...patch, updatedAt: undefined } as Institute;
      delete (updated as { updatedAt?: string }).updatedAt;
      commit({ ...cur, institutes: cur.institutes.length ? [updated, ...cur.institutes.slice(1)] : [updated] }, (gw) =>
        gw.upsertMany('institutes', [updated]),
      );
    },
    [commit],
  );

  const upsertSmsLogs = useCallback(
    async (logs: SmsLog[]) => {
      const cur = dbRef.current;
      const map = new Map(cur.sms_logs.map((l) => [l.id, l]));
      logs.forEach((l) => map.set(l.id, l));
      commit({ ...cur, sms_logs: [...map.values()] }, (gw) => gw.upsertMany('sms_logs', logs));
    },
    [commit],
  );

  const connectServer = useCallback(
    async (url: string) => {
      const clean = url.trim().replace(/\/$/, '');
      const ok = await checkServer(clean, 4000);
      if (!ok) return { ok: false, message: 'No ExamPulse API server answered at that address.' };
      localStorage.setItem(API_BASE_KEY, clean);
      const gw = createServerGateway(clean);
      gwRef.current = gw;
      setBackend('server');
      setBaseUrl(clean);
      try {
        const entries = await Promise.all(COLLECTIONS.map((c) => gw.list(c).then((items) => [c, items] as const)));
        const remote = Object.fromEntries(entries) as unknown as DbShape;
        if (!remote.institutes.length) {
          await gw.pushAll(dbRef.current);
        } else {
          dbRef.current = remote;
          setDb(remote);
        }
      } catch (err) {
        return { ok: true, message: `Connected, but loading remote data failed: ${(err as Error).message}` };
      }
      toast('Connected to the ExamPulse API server', 'success');
      return { ok: true, message: 'Connected to the API server.' };
    },
    [toast],
  );

  const disconnectServer = useCallback(async () => {
    localStorage.removeItem(API_BASE_KEY);
    const gw = createLocalGateway();
    gwRef.current = gw;
    setBackend('local');
    setBaseUrl(DEFAULT_API_BASE);
    const local = readLocalDb();
    dbRef.current = local;
    setDb(local);
    toast('Switched to browser storage (Local mode)', 'info');
  }, [toast]);

  const pushLocalToServer = useCallback(async () => {
    const gw = gwRef.current;
    if (!gw || gw.mode !== 'server') return;
    const local = readLocalDb();
    const merged: DbShape = { ...dbRef.current };
    const bags = merged as unknown as Record<string, Array<{ id: string }>>;
    const localBags = local as unknown as Record<string, Array<{ id: string }>>;
    COLLECTIONS.forEach((c) => {
      const map = new Map(bags[c].map((i) => [i.id, i] as const));
      localBags[c].forEach((i) => map.set(i.id, i));
      bags[c] = [...map.values()];
    });
    await gw.pushAll(merged);
    dbRef.current = merged;
    setDb(merged);
    toast('Local data pushed to the server', 'success');
  }, [toast]);

  const value = useMemo<AppDataValue>(
    () => ({
      ready: backend !== 'checking',
      backend,
      baseUrl,
      db,
      institute: db.institutes[0] || defaultInstitute(),
      activeExam: db.exams.find((e) => e.id === activeExamId),
      activeExamId,
      setActiveExam,
      saveExam,
      deleteExam,
      importStudents,
      removeStudent,
      clearSampleStudents,
      clearAllStudents,
      saveResult,
      deleteResult,
      clearResults,
      updateInstitute,
      upsertSmsLogs,
      connectServer,
      disconnectServer,
      pushLocalToServer,
      toast,
    }),
    [backend, baseUrl, db, activeExamId, setActiveExam, saveExam, deleteExam, importStudents, removeStudent, clearSampleStudents, clearAllStudents, saveResult, deleteResult, clearResults, updateInstitute, upsertSmsLogs, connectServer, disconnectServer, pushLocalToServer, toast],
  );

  return (
    <AppDataContext.Provider value={value}>
      {children}
      <div className="no-print fixed bottom-4 right-4 z-[80] flex flex-col gap-2 pointer-events-none" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm font-medium pointer-events-auto animate-[toast-in_.2s_ease-out] ${
              t.tone === 'success'
                ? 'bg-emerald-600 border-emerald-700 text-white'
                : t.tone === 'error'
                  ? 'bg-rose-600 border-rose-700 text-white'
                  : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside <AppDataProvider>');
  return ctx;
}

export const stamp = (): string => nowIso();
