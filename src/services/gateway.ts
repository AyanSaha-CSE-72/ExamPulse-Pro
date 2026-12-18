import type { Institute, Exam, Student, OMRScanResult, SmsLog } from '../types/exam';

export interface DbShape {
  institutes: Institute[];
  exams: Exam[];
  students: Student[];
  omr_results: OMRScanResult[];
  sms_logs: SmsLog[];
}

export type CollectionName = keyof DbShape;
export type BackendMode = 'local' | 'server';

export const DB_KEY = 'exampulse_db_v2';
export const API_BASE_KEY = 'exampulse_api_base';
export const ACTIVE_EXAM_KEY = 'exampulse_active_exam';
export const DEFAULT_API_BASE = 'http://localhost:4000/api';

export const EMPTY_DB: DbShape = { institutes: [], exams: [], students: [], omr_results: [], sms_logs: [] };
export const COLLECTIONS: CollectionName[] = ['institutes', 'exams', 'students', 'omr_results', 'sms_logs'];

export interface Gateway {
  mode: BackendMode;
  baseUrl: string;
  list<C extends CollectionName>(c: C): Promise<DbShape[C]>;
  upsertMany<C extends CollectionName>(c: C, items: DbShape[C]): Promise<void>;
  remove<C extends CollectionName>(c: C, id: string): Promise<void>;
  pushAll(db: DbShape): Promise<void>;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function readLocalDb(): DbShape {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return clone(EMPTY_DB);
    const parsed = JSON.parse(raw) as Partial<DbShape>;
    return { ...clone(EMPTY_DB), ...parsed };
  } catch {
    return clone(EMPTY_DB);
  }
}

export function writeLocalDb(db: DbShape): void {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function createLocalGateway(): Gateway {
  const mutate = async <C extends CollectionName>(c: C, fn: (items: DbShape[C]) => DbShape[C]): Promise<void> => {
    const db = readLocalDb();
    (db[c] as DbShape[C]) = fn(db[c] || ([] as unknown as DbShape[C]));
    writeLocalDb(db);
  };
  return {
    mode: 'local',
    baseUrl: '',
    list: async (c) => readLocalDb()[c] || ([] as unknown as DbShape[typeof c]),
    upsertMany: async (c, items) =>
      mutate(c, (existing) => {
        const map = new Map(existing.map((i) => [i.id, i] as const));
        items.forEach((i) => map.set(i.id, i));
        return [...map.values()] as DbShape[typeof c];
      }),
    remove: async (c, id) =>
      mutate(c, (existing) => existing.filter((i) => i.id !== id) as DbShape[typeof c]),
    pushAll: async (db) => writeLocalDb(db),
  };
}

export function createServerGateway(baseUrl: string): Gateway {
  const base = baseUrl.replace(/\/$/, '');
  const json = async <T>(url: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
    if (!res.ok) throw new Error(`Server responded ${res.status} ${res.statusText}`);
    return (await res.json()) as T;
  };
  return {
    mode: 'server',
    baseUrl: base,
    list: async (c) => (await json<{ items: DbShape[typeof c] }>(`${base}/${c}`)).items,
    upsertMany: async (c, items) => {
      await json(`${base}/${c}/batch`, { method: 'PUT', body: JSON.stringify({ items }) });
    },
    remove: async (c, id) => {
      await json(`${base}/${c}/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    pushAll: async (db) => {
      for (const c of COLLECTIONS) {
        if (db[c].length) await json(`${base}/${c}/batch`, { method: 'PUT', body: JSON.stringify({ items: db[c] }) });
      }
    },
  };
}

export async function checkServer(baseUrl: string, timeoutMs = 1800): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/health`, { signal: ctrl.signal });
    if (!res.ok) return false;
    const body = (await res.json()) as { ok?: boolean };
    return Boolean(body?.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectGateway(): Promise<Gateway> {
  const base = localStorage.getItem(API_BASE_KEY) || DEFAULT_API_BASE;
  if (await checkServer(base)) return createServerGateway(base);
  return createLocalGateway();
}
