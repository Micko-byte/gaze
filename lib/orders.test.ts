import { describe, expect, it } from 'vitest';
import { chairs } from '@/content/executiveSeating';
import { madeAsShown, pieces, soldInSeaters } from '@/content/furnishings';
import { testSpec } from '@/content/pricing';
import { mpesaPhone, priceOrder, type OrderLine } from './orders';

const set = pieces.find(soldInSeaters)!;
const single = pieces.find((p) => !soldInSeaters(p) && !madeAsShown(p) && testSpec(p).ft !== null)!;
const settings = { extraStepFt: 2, extraStepKes: 3500, twoSeaterPct: 75, oneSeaterPct: 50 };
const sheet = { settings, pieces: { [set.slug]: { price: 200000, ft: 10 }, [single.slug]: { price: 100000, ft: 6 } } };
const price = (line: Partial<OrderLine>, s = sheet) => priceOrder([{ slug: single.slug, qty: 1, described: 'Navy', ...line }], s);
const ok = (r: ReturnType<typeof priceOrder>) => {
  if ('error' in r) throw new Error(r.error);
  return r;
};

describe('priceOrder', () => {
  it('prices from her sheet, with VAT and the 75% deposit', () => {
    expect(ok(price({ qty: 2 }))).toMatchObject({ confirmed: true, invoice: { subtotal: 200000, vat: 32000, total: 232000, deposit: 174000, balance: 58000 } });
  });
  it('charges for added length, and writes the size itself', () => {
    expect(ok(price({ feet: 9 })).items[0]).toMatchObject({ unit: 107000, spec: 'made to 9 ft' });
  });
  it('adds up a couch sold in parts', () => {
    expect(ok(price({ slug: set.slug, parts: { 3: 1, 2: 2, 1: 1 } })).items[0].unit).toBe(200000 + 2 * 150000 + 100000);
  });
  it('is not confirmed while a piece has no price of hers', () => {
    expect(ok(price({}, { settings, pieces: {} } as unknown as typeof sheet)).confirmed).toBe(false);
  });
  it('takes a ready-made chair at its own price', () => {
    expect(ok(price({ slug: `executive-seating/${chairs[0].slug}` }))).toMatchObject({ confirmed: true, invoice: { subtotal: chairs[0].rrp } });
  });
  it('refuses what it cannot price', () => {
    for (const bad of [{ slug: 'nope' }, { qty: 0 }, { qty: 1.5 }, { qty: -1 }, { feet: -4 }, { feet: 1e9 }, { slug: set.slug }, { slug: set.slug, parts: { 3: -1, 2: 1, 1: 0 } }]) {
      expect(price(bad)).toHaveProperty('error');
    }
    expect(priceOrder([], sheet)).toHaveProperty('error');
  });
});

describe('mpesaPhone', () => {
  it('reads Kenyan mobiles however they are typed', () => {
    for (const n of ['0712 345 678', '+254 712-345-678', '254712345678', '712345678']) expect(mpesaPhone(n)).toBe('+254712345678');
    expect(mpesaPhone('0110345678')).toBe('+254110345678');
    for (const n of ['', '0712', '+44 7700 900123', '0201234567']) expect(mpesaPhone(n)).toBeNull();
  });
});
