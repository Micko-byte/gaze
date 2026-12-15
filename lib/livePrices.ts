import { publishedSheet } from '@/content/pricing';
import type { PriceSheet } from './priceSheet';

/** Cleared when she saves, so the new prices show straight away. */
export const PRICES_TAG = 'prices';

/**
 * Server only: the price sheet she last saved from /furnishings/price-list. Before her first save, or with no database
 * set up, it is the sheet shipped with the site. If the database cannot be reached this throws rather than falling
 * back, so Next keeps serving the last good page instead of putting sample prices in front of clients.
 */
export async function livePrices(): Promise<PriceSheet> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return publishedSheet;
  const r = await fetch(`${url}/rest/v1/price_sheets?select=sheet&order=id.desc&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    next: { revalidate: 3600, tags: [PRICES_TAG] },
  });
  if (!r.ok) throw new Error(`The price sheet could not be read (${r.status}).`);
  const [latest] = (await r.json()) as { sheet: PriceSheet }[];
  return latest?.sheet ?? publishedSheet;
}
