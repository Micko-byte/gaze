import { database, isUuid, reply } from '@/lib/db';
import { MPESA_MAX, mpesaPhone } from '@/lib/orders';

/**
 * Sends the M-Pesa prompt for an order's deposit through Nexura. The amount comes from the saved order. A prompt is only
 * a request: the order is marked paid by Nexura's signed callback (/api/payments/nexura) and by nothing else.
 */
export const maxDuration = 30;

const REFUSED: Record<string, [string, number]> = {
  ORDER_NOT_FOUND: ['That order was not found.', 404],
  ALREADY_PAID: ['The deposit for this order is already paid.', 409],
  PRICES_NOT_CONFIRMED: ['We will confirm the prices on your invoice before you pay.', 409],
  PROMPT_OPEN: ['A prompt is already on its way to a phone. Please answer it, or wait three minutes and try again.', 409],
  TOO_MANY_PROMPTS: ['This number has had several prompts already. Please try again in an hour, or call us.', 429],
};

export async function POST(request: Request) {
  const db = database();
  const base = process.env.NEXURA_BASE_URL || 'https://nexura.biz';
  const key = process.env.NEXURA_API_KEY;
  if (!db || !key) return reply({ error: 'M-Pesa payments are not switched on yet.' }, 503);

  const body = (await request.json().catch(() => null)) as { id?: unknown; phone?: unknown } | null;
  const phone = mpesaPhone(String(body?.phone ?? ''));
  if (!isUuid(body?.id)) return reply({ error: 'That order was not found.' }, 404);
  if (!phone) return reply({ error: 'Please enter a Safaricom number, like 0712 345 678.' }, 422);

  const started = await db('rpc/start_payment', { method: 'POST', body: JSON.stringify({ p_order: body.id, p_phone: phone }) });
  const opened = await started.json().catch(() => null);
  if (!started.ok) {
    const [error, status] = REFUSED[opened?.message] ?? ['The payment could not be started. Please try again.', 502];
    return reply({ error }, status);
  }
  const { payment_id, amount, order_no } = opened[0] as { payment_id: string; amount: number; order_no: string };
  const note = (values: object) => db(`payments?id=eq.${payment_id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ...values, updated_at: new Date().toISOString() }) });
  const fail = async (reason: string, error: string) => {
    await note({ status: 'failed', failure_reason: reason.slice(0, 300) });
    return reply({ error }, 502);
  };
  if (amount > MPESA_MAX) return fail('Over the M-Pesa limit', 'This deposit is over the M-Pesa limit for one payment. We will send your invoice instead.');

  let r: Response;
  try {
    r = await fetch(new URL('/api/payments/stk-push', base), {
      method: 'POST',
      headers: { 'X-API-Key': key, 'Idempotency-Key': payment_id, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        amount,
        phone,
        description: `Gaze Furnishings ${order_no}`,
        callback_url: new URL('/api/payments/nexura', request.url).href,
        metadata: { order_id: body.id },
      }),
      // never carry the key on to another address
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    console.error('Nexura could not be reached', payment_id, e);
    return fail('Gateway not reached', 'M-Pesa could not be reached. If a prompt does arrive on your phone, please ignore it and call us.');
  }
  const answer = (await r.json().catch(() => null)) as { merchant_request_id?: unknown; message?: unknown } | null;
  if (!r.ok || typeof answer?.merchant_request_id !== 'string') {
    console.error('Nexura refused a prompt', payment_id, r.status, answer?.message);
    return fail(`Gateway said ${r.status}: ${String(answer?.message ?? '')}`, 'The M-Pesa prompt could not be sent. Please check the number and try again.');
  }
  const kept = await note({ merchant_request_id: answer.merchant_request_id });
  if (!kept.ok) console.error('Payment has no request id saved', payment_id, answer.merchant_request_id);
  return reply({ ok: true });
}
