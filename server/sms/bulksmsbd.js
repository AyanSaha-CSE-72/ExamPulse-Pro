/**
 * BulkSMSBD gateway adapter.
 * Docs: https://bulksmsbd.net/api/smsapi  (GET/POST) and https://bulksmsbd.net/api/getBalanceApi
 */

const SMS_API = process.env.BULKSMSBD_API_URL || 'https://bulksmsbd.net/api/smsapi';
const BALANCE_API = process.env.BULKSMSBD_BALANCE_URL || 'https://bulksmsbd.net/api/getBalanceApi';

export async function send({ apiKey, senderId, numbers, message }) {
  if (!apiKey || !senderId) throw new Error('BulkSMSBD api_key and senderid are required');
  const url = new URL(SMS_API);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('type', 'text');
  url.searchParams.set('number', numbers.join(','));
  url.searchParams.set('senderid', senderId);
  url.searchParams.set('message', message);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    const text = (await res.text()).trim();
    // BulkSMSBD returns 2020 on success; other codes are operator errors.
    if (res.ok && /^2020\b/.test(text)) {
      return { ok: true, providerMessageId: text.split(/[|,\s]/)[1] || text, raw: text };
    }
    return { ok: false, error: `BulkSMSBD response ${res.status}: ${text}`.slice(0, 300), raw: text };
  } finally {
    clearTimeout(timer);
  }
}

export async function balance({ apiKey }) {
  if (!apiKey) return null;
  const res = await fetch(BALANCE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ api_key: apiKey }).toString(),
  });
  const text = (await res.text()).trim();
  const n = parseFloat(text.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : null;
}
