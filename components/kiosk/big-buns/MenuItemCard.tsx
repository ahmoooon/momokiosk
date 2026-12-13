'use client';

import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { buttonClass } from '@/components/ui/Button';
import type { MenuItem } from '@/lib/db/menu';
import type { MenuCategory } from '@/lib/db/menu-seed';
import { MONEY_FORMAT } from '@/lib/i18n/format';
import styles from './big-buns.module.css';

const line = { fill: 'none', stroke: '#26302a', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CUP = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M10 18h24v10a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10z" />
    <path d="M34 21h3a4 4 0 0 1 0 8h-3M17 8v5M24 6v7" />
  </svg>
);
const GLASS = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M13 10h22l-3 30H16z" />
    <path d="M14.5 22h19M29 4l-4 18" />
  </svg>
);
const BOTTLE = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M20 4h8v8l4 6v24H16V18l4-6z" />
    <path d="M16 26h16" />
  </svg>
);
const WINE = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M15 6h18v8a9 9 0 0 1-18 0zM24 23v17M16 42h16" />
  </svg>
);
const FRIES = (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...line}>
    <path d="M12 20h24l-3 22H15z" />
    <path d="M17 20 15 8M22 20V6M27 20l1-13M32 20l3-10" />
  </svg>
);

const TILE: Partial<Record<MenuCategory, { bg: string; icon: React.ReactNode }>> = {
  sides: { bg: 'bg-butter', icon: FRIES },
  coffee: { bg: 'bg-peach', icon: CUP },
  soft_drinks: { bg: 'bg-sage', icon: GLASS },
  juices: { bg: 'bg-butter', icon: GLASS },
  mocktails: { bg: 'bg-sage', icon: GLASS },
  beer: { bg: 'bg-butter', icon: BOTTLE },
  cocktails: { bg: 'bg-peach', icon: GLASS },
  xl_cocktails: { bg: 'bg-peach', icon: GLASS },
  wine: { bg: 'bg-sage', icon: WINE },
  liquor: { bg: 'bg-butter', icon: GLASS },
};

function Picture({ item }: { item: MenuItem }) {
  const frame = 'relative aspect-square w-[clamp(5.5rem,13vw,8rem)] shrink-0 overflow-hidden rounded-[16px] border-2 border-ink';
  if (item.photoUrl) {
    return (
      <span className={frame}>
        <Image src={item.photoUrl} alt="" fill sizes="128px" className="object-cover" />
      </span>
    );
  }
  const tile = TILE[item.category] ?? { bg: 'bg-butter', icon: GLASS };
  return <span className={`${frame} ${tile.bg} grid place-items-center p-5 [&>svg]:size-full`}>{tile.icon}</span>;
}

/**
 * One dish or drink. Add turns straight into a − 1 + stepper (the count pops
 * in and the dot flies to the basket), so the tap's result is the control the
 * guest uses next. Sold-out items and counter-only drinks have no button.
 */
export function MenuItemCard({
  item,
  quantity,
  canAdd,
  onAdd,
  onSet,
}: {
  item: MenuItem & { nameEn?: string };
  quantity: number;
  canAdd: boolean;
  onAdd: (button: HTMLElement) => void;
  onSet: (quantity: number) => void;
}) {
  const t = useTranslations('kiosk.bigBuns');
  const format = useFormatter();
  // Set by an Add tap, so only that stepper animates in (not ones already shown on load).
  const [justAdded, setJustAdded] = useState(false);
  const refocus = useRef(false);
  const increase = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Keyboard users keep their place: focus moves from Add to the new + button.
    if (quantity > 0 && refocus.current) {
      refocus.current = false;
      increase.current?.focus();
    }
  }, [quantity]);

  let action: React.ReactNode;
  if (item.counterOnly) {
    action = null; // the note sits under the name, where it has room
  } else if (!item.available) {
    action = <span className="rounded-full border-2 border-ink bg-white px-4 py-2 text-kiosk-small font-bold">{t('soldOut')}</span>;
  } else if (quantity === 0) {
    action = (
      <button
        type="button"
        aria-label={t('addAria', { name: item.name })}
        disabled={!canAdd}
        onClick={(e) => {
          refocus.current = document.activeElement === e.currentTarget;
          setJustAdded(true);
          onAdd(e.currentTarget);
        }}
        className={buttonClass('butter', 'default', styles.add)}
      >
        {t('add')}
      </button>
    );
  } else {
    action = (
      <div className={styles.stepper} data-entering={justAdded || undefined}>
        <button type="button" aria-label={t('decrease', { name: item.name })} onClick={() => onSet(quantity - 1)}>
          −
        </button>
        <output data-testid="quantity" aria-live="polite">
          <span key={quantity} className={styles.swap}>
            {quantity}
          </span>
        </output>
        <button
          ref={increase}
          type="button"
          aria-label={t('increase', { name: item.name })}
          disabled={!canAdd}
          onClick={() => onSet(quantity + 1)}
        >
          +
        </button>
      </div>
    );
  }

  return (
    <li className="flex gap-4 rounded-tile border-3 border-ink bg-white p-3 pe-4" data-sold-out={!item.available || undefined}>
      <Picture item={item} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-kiosk-body font-extrabold">
            {item.name}
            {/* The counter and receipts use the English name (M7 spec §5.2). */}
            {item.nameEn && item.nameEn !== item.name ? (
              <span lang="en" data-testid="name-en" className="block text-kiosk-small font-semibold text-ink-muted">
                {item.nameEn}
              </span>
            ) : null}
          </h3>
          {item.vegetarian ? (
            <span className="rounded-full border-2 border-ink bg-sage px-2.5 py-0.5 text-sm font-bold">{t('vegetarian')}</span>
          ) : null}
        </div>
        {item.description ? <p className="text-kiosk-small text-ink-muted">{item.description}</p> : null}
        {item.counterOnly ? <p className="text-kiosk-small font-semibold">{t('counterOnly')}</p> : null}
        {item.photoCredit ? <p className="mt-auto text-xs text-ink-muted">{item.photoCredit}</p> : null}
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-3 py-1">
        <p className="font-display text-kiosk-body font-extrabold tabular-nums">
          <span dir="ltr">{t('price', { amount: format.number(item.priceMyr, MONEY_FORMAT) })}</span>
        </p>
        {action}
      </div>
    </li>
  );
}
