/**
 * SSL Wireless (SMS Plus) REST API adapter.
 * Docs: https://smsplus.sslwireless.com/api/v3/send-sms  (POST JSON)
 *   single: { api_token, sid, msisdn: "8801xxxxxxxxx", sms, csms_id }
 *   bulk:   { api_token, sid, msisdn: ["8801...", ...], sms, batch_csms_id }  → /send-sms/bulk
 * Response: { "sms_status": "ok", ... } or { "error": { ... } }
 */

const API_BASE = process.env.SSLWIRELESS_API_URL || 'https://smsplus.sslwireless.com/api/v3/send-sms';

export async function send({ apiKey, sid, numbers, message, csmsId }) {
  if (!apiKey || !sid) throw new Error('SSL Wireless api_token and sid are required');
  const payload =
    numbers.length === 1
      ? { api_token: apiKey, sid, msisdn: numbers[0], sms: message, csms_id: csmsId }
      : { api_token: apiKey, sid, msisdn: numbers, sms: message, batch_csms_id: csmsId };
  const url = numbers.length === 1 ? API_BASE : `${API_BASE}/bulk`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && (data.sms_status === 'ok' || data.sms_status === 'SUCCESSFUL')) {
      return { ok: true, providerMessageId: data.csms_id ?? data.batch_csms_id ?? null, raw: data };
    }
    const error = data?.error ? JSON.stringify(data.error).slice(0, 300) : `SSL Wireless response ${res.status}`;
    return { ok: false, error, raw: data };
  } finally {
    clearTimeout(timer);
  }
}

export async function balance() {
  // SSL Wireless exposes balance on the dashboard; no public v3 balance endpoint is documented.
  return null;
}
