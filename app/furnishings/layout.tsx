import type { ReactNode } from 'react';
import { PricesProvider } from '@/components/Furnishings/Prices';
import { livePrices } from '@/lib/livePrices';

export default async function FurnishingsLayout({ children }: { children: ReactNode }) {
  return <PricesProvider sheet={await livePrices()}>{children}</PricesProvider>;
}
