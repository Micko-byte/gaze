import { database, isUuid, reply } from '@/lib/db';
import { livePrices } from '@/lib/livePrices';
import { priceOrder, type OrderRequest } from '@/lib/orders';

/**
 * The Furnishings checkout. POST saves an order, priced here from her price list whatever the browser says. GET ?id=
 * says how its deposit stands, for the page that waits on M-Pesa; an order is only found by its random id.
 */
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(request: Request) {
  const db = database();
  if (!db) return reply({ error: 'Online orders are not switched on yet.' }, 503);
  const o = (await request.json().catch(() => null)) as OrderRequest | null;
  if (!o || !isUuid(o.id) || !/^GF-\d{6}-[A-Z0-9]{4}$/.test(o.no) || !['mpesa', 'card', 'bank'].includes(o.payBy)) return reply({ error: 'That order could not be read.' }, 400);

  const who = { name: text(o.name, 120), phone: text(o.phone, 40), email: text(o.email, 254), address: text(o.address, 400) };
  if (!who.name || !who.phone || !who.address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(who.email)) return reply({ error: 'Please check your name, phone, email and delivery address.' }, 422);

  const priced = priceOrder(o.lines, await livePrices());
  if ('error' in priced) return reply({ error: priced.error }, 422);
  if (priced.invoice.deposit !== o.deposit) {
    return reply({ error: 'A price changed while this was in your cart. The total is now up to date: please check it, then place your order.', units: priced.items.map((i) => i.unit) }, 409);
  }

  const saved = await db('furnishings_orders', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      id: o.id,
      no: o.no,
      ...who,
      birthday: text(o.birthday, 40) || null,
      pay_by: o.payBy,
      items: priced.items,
      ...priced.invoice,
      prices_confirmed: priced.confirmed,
      ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      user_agent: request.headers.get('user-agent')?.slice(0, 400) ?? null,
    }),
  });
  if (!saved.ok) return reply({ error: 'Your order could not be saved just now. Please try again.' }, 502);
  return reply({ id: o.id });
}

export async function GET(request: Request) {
  const db = database();
  const id = new URL(request.url).searchParams.get('id');
  if (!db || !isUuid(id)) return reply({ error: 'Order not found.' }, 404);
  const r = await db(`payments?order_id=eq.${id}&select=status,receipt&order=created_at.desc`);
  if (!r.ok) return reply({ error: 'This could not be checked just now.' }, 502);
  const tries = (await r.json()) as { status: string; receipt: string | null }[];
  const paid = tries.find((t) => t.status === 'completed');
  return reply({ status: paid ? 'paid' : (tries[0]?.status ?? 'none'), receipt: paid?.receipt ?? null });
}
