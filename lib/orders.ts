import { chairs } from '@/content/executiveSeating';
import { pieces, soldInSeaters } from '@/content/furnishings';
import { pricesFrom, unitPrice } from '@/content/pricing';
import { invoiceFor, type Invoice } from './pricing';
import type { PriceSheet } from './priceSheet';

/** The most Safaricom lets through in one M-Pesa payment. A larger deposit is paid from the invoice. */
export const MPESA_MAX = 250_000;

export type PayBy = 'mpesa' | 'card' | 'bank';
/** One line as the browser sends it: what was chosen, never what it costs. */
export type OrderLine = { slug: string; qty: number; described: string; feet?: number; parts?: Record<number, number> };
export type OrderItem = OrderLine & { name: string; spec: string; unit: number };
export type OrderRequest = {
  id: string;
  no: string;
  lines: OrderLine[];
  /** The deposit on the buyer's screen, so a price that changed since is never charged unseen. */
  deposit: number;
  payBy: PayBy;
  name: string;
  phone: string;
  email: string;
  address: string;
  birthday?: string;
};

/** A Kenyan mobile number as +254…, or null. */
export function mpesaPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '').replace(/^\+?254|^0/, '');
  return /^[17]\d{8}$/.test(digits) ? `+254${digits}` : null;
}

/** Works out an order from the price sheet, or says what is wrong with it. Confirmed is false while any price is indicative. */
export function priceOrder(lines: ReadonlyArray<OrderLine>, sheet: PriceSheet): { items: OrderItem[]; invoice: Invoice; confirmed: boolean } | { error: string } {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 50) return { error: 'The cart could not be read.' };
  const prices = pricesFrom(sheet);
  const items: OrderItem[] = [];
  let confirmed = true;
  for (const l of lines) {
    if (!Number.isInteger(l?.qty) || l.qty < 1 || l.qty > 200) return { error: 'Please check the quantities in your cart.' };
    const line = { slug: l.slug, qty: l.qty, described: String(l.described ?? '').slice(0, 200) };
    const chair = chairs.find((c) => `executive-seating/${c.slug}` === l.slug);
    if (chair) {
      items.push({ ...line, name: chair.name, spec: chair.kind, unit: chair.rrp });
      continue;
    }
    const piece = pieces.find((p) => p.slug === l.slug);
    if (!piece) return { error: 'A piece in your cart is no longer available. Please remove it and try again.' };
    const { feet, parts } = l;
    const spec = prices.pieceSpec(piece);
    if (feet !== undefined && (spec.ft === null || typeof feet !== 'number' || !(feet > 0 && feet <= 100))) return { error: `Please check the length of the ${piece.name}.` };
    const counts = [3, 2, 1].map((s) => parts?.[s] ?? 0);
    if (soldInSeaters(piece) && (counts.some((n) => !Number.isInteger(n) || n < 0 || n > 50) || !counts.some((n) => n > 0))) {
      return { error: `Please add the ${piece.name} to your cart again, so we have the seats you want.` };
    }
    items.push({
      ...line,
      ...(feet !== undefined && { feet }),
      ...(soldInSeaters(piece) && { parts: { 3: counts[0], 2: counts[1], 1: counts[2] } }),
      name: piece.name,
      spec: feet !== undefined ? `made to ${feet} ft` : `standard: ${spec.size}`,
      unit: unitPrice(piece, prices, { feet, parts }),
    });
    confirmed &&= spec.confirmed;
  }
  return { items, invoice: invoiceFor(items.reduce((sum, i) => sum + i.unit * i.qty, 0)), confirmed };
}
