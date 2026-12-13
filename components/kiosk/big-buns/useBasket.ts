'use client';

import { useCallback, useMemo, useState } from 'react';
import { MAX_ITEMS, MAX_PER_ITEM, type BasketLine } from '@/lib/rules/big-buns';

export type Basket = {
  lines: BasketLine[];
  count: number;
  quantityOf: (itemId: string) => number;
  /** True when one more of this item still fits the limits. */
  canAdd: (itemId: string) => boolean;
  add: (itemId: string) => boolean;
  set: (itemId: string, quantity: number) => void;
  remove: (itemId: string) => void;
  clear: () => void;
};

/** The guest's Big Buns basket, in screen state only (an idle reset or Home clears it). */
export function useBasket(): Basket {
  const [lines, setLines] = useState<BasketLine[]>([]);
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const quantityOf = useCallback((id: string) => lines.find((l) => l.itemId === id)?.quantity ?? 0, [lines]);
  const canAdd = useCallback((id: string) => count < MAX_ITEMS && quantityOf(id) < MAX_PER_ITEM, [count, quantityOf]);

  const set = useCallback((itemId: string, quantity: number) => {
    setLines((ls) => {
      const others = ls.filter((l) => l.itemId !== itemId);
      const room = MAX_ITEMS - others.reduce((n, l) => n + l.quantity, 0);
      const q = Math.max(0, Math.min(quantity, MAX_PER_ITEM, room));
      if (q === 0) return others;
      const at = ls.findIndex((l) => l.itemId === itemId);
      return at === -1 ? [...ls, { itemId, quantity: q }] : ls.map((l) => (l.itemId === itemId ? { itemId, quantity: q } : l));
    });
  }, []);
  const add = useCallback(
    (itemId: string) => {
      if (!canAdd(itemId)) return false;
      set(itemId, quantityOf(itemId) + 1);
      return true;
    },
    [canAdd, quantityOf, set],
  );
  const remove = useCallback((itemId: string) => setLines((ls) => ls.filter((l) => l.itemId !== itemId)), []);
  const clear = useCallback(() => setLines([]), []);

  return useMemo(
    () => ({ lines, count, quantityOf, canAdd, add, set, remove, clear }),
    [lines, count, quantityOf, canAdd, add, set, remove, clear],
  );
}
