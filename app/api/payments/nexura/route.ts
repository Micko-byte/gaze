import { createHmac, timingSafeEqual } from 'node:crypto';
import { database, reply } from '@/lib/db';

/**
 * Nexura calls this when an M-Pesa payment completes or fails. It is believed only with a fresh, correct signature:
 * HMAC SHA-256 of "<timestamp>.<raw body>" under our API key, the same contract as the Nature's Best Africa site.
 */
export async function POST(request: Request) {
  const db = database();
  const key = process.env.NEXURA_API_KEY;
  if (!db || !key) return reply({ error: 'Not switched on.' }, 503);

  const raw = await request.text();
  const sent = request.headers.get('x-nexura-timestamp') ?? '';
  if (!/^\d+$/.test(sent) || Math.abs(Date.now() / 1000 - Number(sent)) > 300) return reply({ error: 'Stale timestamp.' }, 401);
  const expected = Buffer.from(createHmac('sha256', key).update(`${sent}.${raw}`).digest('hex'));
  const given = Buffer.from((request.headers.get('x-nexura-signature-v2') ?? '').toLowerCase());
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return reply({ error: 'Wrong signature.' }, 401);

  let body: { source?: string; event?: Record<string, unknown> } | null;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: 'Not JSON.' }, 400);
  }
  // the test button in Nexura's dashboard
  if (body?.source === 'nexura.tuma.webhook.test') return reply({ received: true });

  const e = body?.event;
  if (typeof e?.merchant_request_id !== 'string' || typeof e.status !== 'string' || typeof e.amount !== 'number') return reply({ error: 'Payment details are missing.' }, 400);
  const str = (v: unknown) => (typeof v === 'string' ? v : null);
  const r = await db('rpc/settle_payment', {
    method: 'POST',
    body: JSON.stringify({ p_request: e.merchant_request_id, p_status: e.status, p_amount: e.amount, p_receipt: str(e.mpesa_receipt_number), p_provider_id: str(e.payment_id) }),
  });
  const result = r.ok ? await r.json() : 'error';
  if (result === 'ok') return reply({ received: true });
  // anything else is answered with an error, so the gateway tries again and the log shows it
  console.error('Nexura payment not recorded', result, e.merchant_request_id, e.status, e.amount, e.mpesa_receipt_number);
  return reply({ error: 'This payment could not be recorded.' }, result === 'unknown' ? 404 : result === 'amount' ? 422 : 502);
}
