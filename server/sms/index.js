import * as bulksmsbd from './bulksmsbd.js';
import * as sslwireless from './sslwireless.js';

export const GATEWAYS = {
  bulksmsbd,
  sslwireless,
};

export function toGatewayNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('00880')) return digits.slice(2);
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `88${digits}`;
  return digits;
}

export async function sendOne({ gateway, settings, phone, message, reference }) {
  const adapter = GATEWAYS[gateway] || bulksmsbd;
  const numbers = [toGatewayNumber(phone)];
  if (gateway === 'sslwireless') {
    return adapter.send({ apiKey: settings.apiKey, sid: settings.sslSid || settings.senderId, numbers, message, csmsId: reference });
  }
  return adapter.send({ apiKey: settings.apiKey, senderId: settings.senderId, numbers, message });
}

export async function checkBalance({ gateway, settings }) {
  const adapter = GATEWAYS[gateway] || bulksmsbd;
  try {
    const value = await adapter.balance({ apiKey: settings.apiKey });
    return { value: typeof value === 'number' ? value : null, source: gateway === 'bulksmsbd' ? 'BulkSMSBD getBalanceApi' : 'SSL Wireless (manual)' };
  } catch (err) {
    return { value: null, source: null, error: err.message };
  }
}
