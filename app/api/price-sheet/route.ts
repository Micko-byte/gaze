import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { pieces } from '@/content/furnishings';
import { PRICES_TAG } from '@/lib/livePrices';
import { cleanSheet } from '@/lib/priceSheet';

export const dynamic = 'force-dynamic';

const slugs = new Set(pieces.map((p) => p.slug));

const digest = (s: string) => createHash('sha256').update(s).digest();
const reply = (body: object, status: number) => NextResponse.json(body, { status });
const config = () => {
  const password = process.env.PRICE_SHEET_PASSWORD;
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return password && url && key ? { password, url, key } : null;
};

/** Tells the price list whether it can save straight to the site, or should send her prices on WhatsApp instead. */
export async function GET() {
  return reply({ configured: Boolean(config()) }, 200);
}

/**
 * Publishes the price sheet: adds it to Supabase `price_sheets` and refreshes the Furnishings pages, so her prices are
 * live at once. It runs only with PRICE_SHEET_PASSWORD and the Supabase keys set on the host.
 */
export async function POST(request: Request) {
  const c = config();
  if (!c) return reply({ error: 'not-configured' }, 503);

  let body: { password?: unknown; sheet?: unknown };
  try {
    body = await request.json();
  } catch {
    return reply({ error: 'The price sheet could not be read.' }, 400);
  }

  if (typeof body.password !== 'string' || !timingSafeEqual(digest(body.password), digest(c.password))) {
    await new Promise((r) => setTimeout(r, 1000)); // slows guessing
    return reply({ error: 'wrong-password' }, 401);
  }

  const cleaned = cleanSheet(body.sheet, slugs);
  if (!cleaned.ok) return reply({ error: cleaned.error }, 400);

  const saved = await fetch(`${c.url}/rest/v1/price_sheets`, {
    method: 'POST',
    headers: { apikey: c.key, Authorization: `Bearer ${c.key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ sheet: cleaned.sheet }),
  });
  if (!saved.ok) return reply({ error: 'The site could not save the prices. Nothing was changed.' }, 502);
  revalidateTag(PRICES_TAG);
  return reply({ ok: true, priced: Object.values(cleaned.sheet.pieces).filter((p) => p.price !== undefined).length }, 200);
}