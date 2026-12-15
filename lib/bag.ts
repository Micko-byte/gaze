'use client';

import { useSyncExternalStore } from 'react';
import type { Configuration } from '@/content/furnishings';

/** One line in the Gaze Furnishings bag: a piece in the client's chosen fabric, colour and finish. */
export type BagItem = {
  key: string;
  slug: string;
  name: string;
  photo?: string;
  /** Left out for ready-made pieces, which have no fabric or finish to choose. */
  config?: Configuration;
  /** What the configuration reads as: "Midnight Navy Bouclé with Brass Accents". */
  described: string;
  /** The size as chosen: "standard: 10 ft W × 3 ft D" or "made to 14 ft". */
  spec: string;
  /** The made-to-measure length, and the seats chosen for a couch sold in parts: what the checkout prices from. */
  feet?: number;
  parts?: Record<number, number>;
  /** The base price of one, excluding VAT. */
  unit: number;
  qty: number;
  imported?: boolean;
  /** A ready-made piece: its timing is confirmed with the client rather than made to order. */
  readyMade?: boolean;
};

const KEY = 'gaze.furn.bag.v3';
const EMPTY: BagItem[] = [];
let items: BagItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (Array.isArray(saved)) items = saved;
  } catch {
    /* a private window, or nothing saved: start empty */
  }
}

function commit(next: BagItem[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable: the bag still works for this visit */
  }
  listeners.forEach((l) => l());
}

/** The bag lives in this browser (localStorage), so it survives moving between pages and coming back later. */
export const bag = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get() {
    load();
    return items;
  },
  add(item: Omit<BagItem, 'key'>) {
    load();
    const key = `${item.slug}|${item.described}|${item.spec}`;
    const same = items.find((i) => i.key === key);
    commit(same ? items.map((i) => (i === same ? { ...i, qty: i.qty + item.qty } : i)) : [...items, { ...item, key }]);
  },
  setQty(key: string, qty: number) {
    commit(qty < 1 ? items.filter((i) => i.key !== key) : items.map((i) => (i.key === key ? { ...i, qty } : i)));
  },
  /** Brings the prices up to date, in the order of the lines. */
  reprice(units: ReadonlyArray<number>) {
    commit(items.map((i, n) => ({ ...i, unit: units[n] ?? i.unit })));
  },
  remove(key: string) {
    commit(items.filter((i) => i.key !== key));
  },
  clear() {
    commit(EMPTY);
  },
};

/** The base price of everything in the cart, excluding VAT. */
export const bagSubtotal = (items: ReadonlyArray<BagItem>) => items.reduce((sum, i) => sum + i.unit * i.qty, 0);

export function useBag(): BagItem[] {
  return useSyncExternalStore(bag.subscribe, bag.get, () => EMPTY);
}

/** Opens the bag drawer from anywhere in Gaze Furnishings (the drawer lives in the header). */
export const openBag = () => window.dispatchEvent(new Event('gaze:bag'));
