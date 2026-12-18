import { Router } from 'express';
import { list, upsertMany, updateFields, findById } from '../db.js';
import { sendOne, checkBalance } from '../sms/index.js';

const router = Router();

function instituteSettings() {
  const inst = list('institutes')[0];
  return inst?.sms || { gateway: 'bulksmsbd', apiKey: process.env.SMS_API_KEY || '', senderId: process.env.SMS_SENDER_ID || '', sslSid: process.env.SMS_SSL_SID || '' };
}

/** GET /api/sms/logs?examId=...&ids=a,b */
router.get('/logs', (req, res) => {
  let items = list('sms_logs');
  if (req.query.examId !== undefined) items = items.filter((l) => l.examId === (req.query.examId || null));
  if (req.query.ids) {
    const ids = String(req.query.ids).split(',');
    items = items.filter((l) => ids.includes(l.id));
  }
  res.json({ items });
});

/** POST /api/sms/send-bulk  { items: SmsLog[] } → calls the real gateway for every item */
router.post('/send-bulk', async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: 'items is required' });
  const settings = instituteSettings();
  if (!settings.apiKey) {
    return res.status(400).json({ error: 'SMS gateway credentials are not configured. Set them in Institute Settings or SMS_API_KEY / SMS_SENDER_ID env vars.' });
  }
  upsertMany('sms_logs', items.map((l) => ({ ...l, status: 'Queued', simulated: false })));
  const results = [];
  for (const item of items) {
    const gateway = item.gateway || settings.gateway;
    const reference = item.id.replace(/[^a-zA-Z0-9]/g, '').slice(-30) || Date.now();
    let patch;
    try {
      const r = await sendOne({ gateway, settings, phone: item.recipient, message: item.body, reference });
      patch = r.ok
        ? { status: 'Sent', providerMessageId: r.providerMessageId, error: null, updatedAt: new Date().toISOString() }
        : { status: 'Failed', error: r.error, updatedAt: new Date().toISOString() };
    } catch (err) {
      patch = { status: 'Failed', error: err.message, updatedAt: new Date().toISOString() };
    }
    results.push(updateFields('sms_logs', item.id, patch) || { ...item, ...patch });
  }
  res.json({ items: results });
});

/** GET /api/sms/balance */
router.get('/balance', async (_req, res) => {
  const settings = instituteSettings();
  if (!settings.apiKey) return res.status(400).json({ balance: null, error: 'Gateway credentials not configured' });
  const r = await checkBalance({ gateway: settings.gateway, settings });
  if (r.value === null) return res.status(502).json({ balance: null, source: r.source, error: r.error || 'Gateway did not return a balance' });
  res.json({ balance: r.value, source: r.source });
});

/**
 * POST /api/sms/dlr – delivery report callback (configure your gateway's DLR URL to point here).
 * Body: { ref: <providerMessageId | csms_id>, status: 'DELIVERED' | 'FAILED' | 'SENT', reason? }
 */
router.post('/dlr', (req, res) => {
  const { ref, status, reason } = req.body || {};
  if (!ref) return res.status(400).json({ error: 'ref is required' });
  const log = list('sms_logs').find((l) => l.providerMessageId === String(ref) || l.id === String(ref));
  if (!log) return res.status(404).json({ error: 'No SMS log matches that reference' });
  const next = String(status || '').toUpperCase().startsWith('DELIV') ? 'Delivered' : String(status || '').toUpperCase().startsWith('FAIL') ? 'Failed' : 'Sent';
  const updated = updateFields('sms_logs', log.id, { status: next, error: next === 'Failed' ? reason || 'Delivery failed' : null, updatedAt: new Date().toISOString() });
  res.json({ ok: true, item: updated });
});

/** GET /api/sms/logs/:id */
router.get('/logs/:id', (req, res) => {
  const item = findById('sms_logs', req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json({ item });
});

export default router;
