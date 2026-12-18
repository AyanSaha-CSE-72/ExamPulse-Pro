import type { SmsLog } from '../types/exam';
import type { BackendMode } from './gateway';
import { nowIso, toInternationalBd } from '../utils/helpers';

export const SMS_RATE_BDT = 0.35;

export type TemplateVars = Record<string, string | number | null | undefined>;

export function buildMessage(template: string, vars: TemplateVars): string {
  return template.replace(/\{(\w+)\}/g, (m, key) => {
    const v = vars[key];
    return v === undefined || v === null || v === '' ? m : String(v);
  });
}

export function countSegments(body: string, language: 'bn' | 'en'): number {
  const len = Array.from(body).length;
  return Math.max(1, Math.ceil(len / (language === 'bn' ? 70 : 160)));
}

export const TEMPLATE_VARIABLES = ['name', 'roll', 'score', 'max', 'gpa', 'position', 'exam', 'institute', 'class', 'set'];

export interface SmsProgress {
  done: number;
  total: number;
  delivered: number;
  failed: number;
}

export interface SendBulkArgs {
  logs: SmsLog[];
  mode: BackendMode;
  baseUrl: string;
  onLogs: (logs: SmsLog[]) => void;
  onProgress?: (p: SmsProgress) => void;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const FAILURE_REASONS = [
  'Operator route timeout (MSISDN unreachable)',
  'Number rejected by operator (do-not-disturb / invalid MSISDN)',
  'Insufficient balance at gateway',
];

/**
 * Dispatches result SMS. In server mode the Express backend calls the real BulkSMSBD / SSL Wireless APIs;
 * in local mode delivery is simulated (clearly flagged as `simulated` on every log) so the full workflow
 * (status tracking, balance deduction, logs) can be exercised without credentials.
 */
export async function sendBulkSms(args: SendBulkArgs): Promise<SmsLog[]> {
  if (!args.logs.length) return [];

  if (args.mode === 'server') {
    const base = args.baseUrl.replace(/\/$/, '');
    const res = await fetch(`${base}/sms/send-bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: args.logs }),
    });
    if (!res.ok) throw new Error(`SMS gateway error (${res.status})`);
    const body = (await res.json()) as { items: SmsLog[] };
    const current = new Map(body.items.map((l) => [l.id, l]));
    args.onLogs(args.logs.map((l) => current.get(l.id) || l));
    // Poll for delivery reports pushed by the gateway (DLR callback → /api/sms/dlr)
    for (let i = 0; i < 8; i++) {
      await sleep(2500);
      try {
        const examId = args.logs[0].examId;
        const r = await fetch(`${base}/sms/logs?examId=${encodeURIComponent(examId || '')}`);
        if (!r.ok) break;
        const data = (await r.json()) as { items: SmsLog[] };
        const byId = new Map(data.items.map((l) => [l.id, l]));
        args.onLogs(args.logs.map((l) => byId.get(l.id) || l));
        if (data.items.every((l) => l.status === 'Delivered' || l.status === 'Failed')) break;
      } catch {
        break;
      }
    }
    return args.logs;
  }

  // ---- Simulated local delivery ----
  const logs: SmsLog[] = args.logs.map((l) => ({ ...l, status: 'Queued', simulated: true }));
  args.onLogs(logs.map((l) => ({ ...l })));
  const progress: SmsProgress = { done: 0, total: logs.length, delivered: 0, failed: 0 };
  args.onProgress?.({ ...progress });
  for (let i = 0; i < logs.length; i += 4) {
    await Promise.all(
      logs.slice(i, i + 4).map(async (log) => {
        await sleep(300 + Math.random() * 450);
        log.status = 'Sent';
        log.updatedAt = nowIso();
        args.onLogs(logs.map((l) => ({ ...l })));
        await sleep(650 + Math.random() * 900);
        const ok = Math.random() > 0.06;
        if (ok) {
          log.status = 'Delivered';
          log.providerMessageId = `SIM-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}`;
          progress.delivered++;
        } else {
          log.status = 'Failed';
          log.error = FAILURE_REASONS[Math.floor(Math.random() * FAILURE_REASONS.length)];
          progress.failed++;
        }
        log.updatedAt = nowIso();
        progress.done++;
        args.onLogs(logs.map((l) => ({ ...l })));
        args.onProgress?.({ ...progress });
      }),
    );
  }
  return logs.map((l) => ({ ...l }));
}

export function toGatewayNumber(phone: string): string {
  return toInternationalBd(phone);
}

export async function checkBalanceReal(gateway: 'bulksmsbd' | 'sslwireless', apiKey: string): Promise<number | null> {
  try {
    if (gateway === 'bulksmsbd') {
      const res = await fetch('https://bulksmsbd.net/api/getBalanceApi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ api_key: apiKey }).toString(),
      });
      const text = (await res.text()).trim();
      const n = parseFloat(text.replace(/[^\d.]/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    return null;
  } catch {
    return null;
  }
}
