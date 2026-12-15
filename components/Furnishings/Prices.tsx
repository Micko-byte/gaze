'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { pieces } from '@/content/furnishings';
import { pricesFrom, publishedSheet } from '@/content/pricing';
import { kes } from '@/lib/pricing';
import type { PriceSheet } from '@/lib/priceSheet';

const Prices = createContext(pricesFrom(publishedSheet));

/** Gives the Furnishings pages the prices she last saved (app/furnishings/layout.tsx reads them). */
export function PricesProvider({ sheet, children }: { sheet: PriceSheet; children: ReactNode }) {
  const prices = useMemo(() => pricesFrom(sheet), [sheet]);
  return <Prices.Provider value={prices}>{children}</Prices.Provider>;
}

export const usePrices = () => useContext(Prices);

/** A piece's price, for the parts of the catalogue drawn on the server. */
export function PiecePrice({ slug }: { slug: string }) {
  const { pieceSpec } = usePrices();
  return <>{kes(pieceSpec(pieces.find((p) => p.slug === slug)!).price)}</>;
}
