'use client';

import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { createPortal } from 'react-dom';
import { useTopBarSlot } from '@/components/kiosk/KioskShell';
import styles from './big-buns.module.css';

const BAG = (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
    <path d="M4.5 9h17l-1.4 13H5.9z" />
    <path d="M9 9V7a4 4 0 0 1 8 0v2" />
  </svg>
);

/**
 * The basket in the top bar, beside the language pill. It appears as soon as
 * the basket has something (v4), and `shown` is the number on it, which
 * catches up when the flying dot lands. `count` is the real count, for the label.
 */
export function BasketPill({ count, shown, onOpen, pillRef }: { count: number; shown: number; onOpen: () => void; pillRef: Ref<HTMLButtonElement> }) {
  const t = useTranslations('kiosk.bigBuns');
  const slot = useTopBarSlot();
  if (!slot) return null;
  return createPortal(
    <button
      ref={pillRef}
      type="button"
      data-testid="basket-pill"
      data-on={count > 0}
      aria-label={t('basket', { count })}
      onClick={onOpen}
      className={styles.pill}
    >
      {BAG}
      <span key={shown} data-testid="basket-count" className={`${styles.swap} min-w-[0.7em] text-center tabular-nums`}>
        {shown}
      </span>
    </button>,
    slot,
  );
}
