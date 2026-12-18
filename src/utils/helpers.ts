import type { Exam, MarkingRule } from '../types/exam';
import type { SetCode } from '../types/omr';

export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

/** Human labels for booklet sets. The printed sheet codes them as bubbles A–D (top to bottom). */
export const SET_LABELS: Record<SetCode, string> = { A: 'Set 1', B: 'Set 2', C: 'Set 3', D: 'Set 4' };

/** Effective marking rule for a booklet set (per-set override when present, otherwise the exam default). */
export function markingForSet(exam: Pick<Exam, 'marking' | 'setMarking'>, set: SetCode): MarkingRule {
  return exam.setMarking?.[set] ?? exam.marking;
}

export const uid = (prefix = 'id'): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const nowIso = (): string => new Date().toISOString();

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Bangladesh national GPA-5.0 grading scale (SSC / HSC). */
const GPA_BANDS: Array<[number, number, string]> = [
  [80, 5, 'A+'],
  [70, 4, 'A'],
  [60, 3.5, 'A-'],
  [50, 3, 'B'],
  [40, 2, 'C'],
  [33, 1, 'D'],
  [-Infinity, 0, 'F'],
];

export function gpaFromPercent(percent: number): number {
  for (const [min, gpa] of GPA_BANDS) if (percent >= min) return gpa;
  return 0;
}

export function gradeFromPercent(percent: number): string {
  for (const [min, , grade] of GPA_BANDS) if (percent >= min) return grade;
  return 'F';
}

export function normalizeBdPhone(raw: string): string {
  let s = (raw || '').replace(/\D/g, '');
  if (s.startsWith('00880')) s = s.slice(5);
  else if (s.startsWith('880')) s = s.slice(2);
  return s;
}

export function isValidBdPhone(phone: string): boolean {
  return /^01[3-9]\d{8}$/.test(phone);
}

export function toInternationalBd(phone: string): string {
  return phone.startsWith('0') ? `880${phone.slice(1)}` : phone;
}

export function formatDate(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Minimal RFC-4180 CSV parser (handles quoted fields, embedded commas and newlines). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length));
}

export function toCsv(rows: Array<Array<string | number>>): string {
  return rows
    .map((r) => r.map((c) => {
      const s = String(c ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(','))
    .join('\r\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob(['\uFEFF' + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Parses bulk-pasted answer keys such as "1:A, 2:C, 3:B" / "1 A\n2 C" / "1-A 2-C" / "ACBDA..."
 */
export function parseBulkAnswerKey(
  text: string,
  questionCount: number,
  optionsCount: number,
): { key: Record<number, string>; errors: string[]; filled: number } {
  const key: Record<number, string> = {};
  const errors: string[] = [];
  const valid = new Set(LETTERS.slice(0, optionsCount));
  const tokens = text
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const letterOnly: string[] = [];
  tokens.forEach((token, idx) => {
    const m = token.match(/^(\d+)\s*[:.\-=\s]\s*([A-Ea-e])$/);
    if (m) {
      const q = Number(m[1]);
      const letter = m[2].toUpperCase();
      if (q < 1 || q > questionCount) {
        errors.push(`Token ${idx + 1}: question ${q} is out of range (1–${questionCount})`);
        return;
      }
      if (key[q]) errors.push(`Question ${q} was given twice – the last value (${letter}) is kept`);
      key[q] = letter;
      return;
    }
    if (/^[A-Ea-e]$/.test(token)) {
      letterOnly.push(token.toUpperCase());
      return;
    }
    const seq = token.match(/^[A-Ea-e]{2,}$/);
    if (seq) {
      letterOnly.push(...seq[0].toUpperCase().split(''));
      return;
    }
    errors.push(`Could not read "${token}"`);
  });
  if (letterOnly.length && Object.keys(key).length === 0) {
    if (letterOnly.length > questionCount) {
      errors.push(`Received ${letterOnly.length} letters but the exam has ${questionCount} questions – extra letters ignored`);
    }
    letterOnly.slice(0, questionCount).forEach((letter, i) => {
      if (valid.has(letter)) key[i + 1] = letter;
      else errors.push(`Question ${i + 1}: option ${letter} does not exist on a ${optionsCount}-option sheet`);
    });
  } else if (letterOnly.length) {
    errors.push(`${letterOnly.length} loose letter(s) were ignored – use the "number:letter" format`);
  }
  Object.entries(key).forEach(([q, letter]) => {
    if (!valid.has(letter)) {
      errors.push(`Question ${q}: option ${letter} does not exist on a ${optionsCount}-option sheet`);
      delete key[Number(q)];
    }
  });
  return { key, errors, filled: Object.keys(key).length };
}

/** Deterministic PRNG (mulberry32) so sample sheets are reproducible. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function keyCompleteness(key: Record<number, string>, questionCount: number): number {
  let n = 0;
  for (let q = 1; q <= questionCount; q++) if (key[q]) n++;
  return n;
}

/** Creates a shuffled variant of a key (per-question option permutation) for alternate sets. */
export function shuffledKey(source: Record<number, string>, questionCount: number, optionsCount: number, seed: number): Record<number, string> {
  const rnd = mulberry32(seed);
  const letters = LETTERS.slice(0, optionsCount);
  const out: Record<number, string> = {};
  for (let q = 1; q <= questionCount; q++) {
    const src = source[q];
    if (!src) continue;
    const perm = [...letters];
    for (let i = perm.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    out[q] = perm[letters.indexOf(src)];
  }
  return out;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Builds a realistic response pattern for a sample sheet (blanks, double marks, mostly correct). */
export function generateSampleMarks(
  key: Record<number, string>,
  questionCount: number,
  optionsCount: number,
  seed: number,
): Record<number, string[]> {
  const rnd = mulberry32(seed);
  const marks: Record<number, string[]> = {};
  const letters = LETTERS.slice(0, optionsCount);
  const other = (not: string): string => {
    let c = letters[Math.floor(rnd() * optionsCount)];
    while (c === not) c = letters[Math.floor(rnd() * optionsCount)];
    return c;
  };
  for (let q = 1; q <= questionCount; q++) {
    const r = rnd();
    const correct = key[q] || letters[0];
    if (r < 0.1) {
      marks[q] = [];
      continue;
    }
    if (r < 0.125) {
      marks[q] = [correct, other(correct)];
      continue;
    }
    marks[q] = [rnd() < 0.84 ? correct : other(correct)];
  }
  return marks;
}
