'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import type { MenuItem } from '@/lib/db/menu';
import { MONEY_FORMAT } from '@/lib/i18n/format';
import { MAX_PER_ITEM } from '@/lib/rules/big-buns';
import type { Basket } from './useBasket';
import styles from './big-buns.module.css';

/**
 * Review: lines with steppers and Remove, the total and the price note, then
 * Pay and pick up (anyone) or I'm staying at MoMo's (verify, then room or pickup).
 */
export function ReviewStep({
  items,
  basket,
  total,
  soldOut,
  error,
  closedText,
  onPayPickup,
  onStaying,
  onBackToMenu,
}: {
  items: Map<string, MenuItem>;
  basket: Basket;
  total: number;
  soldOut: string[];
  error: string | null;
  /** Set while Big Buns is closed: ordering is blocked with this message. */
  closedText: string | null;
  onPayPickup: () => void;
  onStaying: () => void;
  onBackToMenu: () => void;
}) {
  const t = useTranslations('kiosk.bigBuns');
  const format = useFormatter();
  const money = (n: number) => <span dir="ltr">{t('price', { amount: format.number(n, MONEY_FORMAT) })}</span>;
  const lines = basket.lines.filter((l) => items.has(l.itemId));

  return (
    <section className="flex flex-col gap-6">
      <h2 className="text-kiosk-title font-semibold">{t('reviewTitle')}</h2>

      {error ? (
        <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 text-kiosk-body font-bold">
          {error}
        </p>
      ) : null}

      {soldOut.length > 0 ? (
        <ul data-testid="sold-out-lines" className="flex flex-col gap-2">
          {soldOut.map((name) => (
            <li key={name} className="flex items-center justify-between gap-4 rounded-tile border-3 border-dashed border-ink bg-cream px-5 py-3 text-kiosk-body">
              <span className="text-ink-muted line-through">{name}</span>
              <span className="rounded-full border-2 border-ink bg-peach px-3 py-1 text-kiosk-small font-bold">{t('justSoldOut')}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {lines.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-tile border-3 border-ink bg-white p-6">
          <p className="text-kiosk-body">{t('empty')}</p>
          <Button variant="secondary" size="kiosk" onClick={onBackToMenu}>
            {t('backToMenu')}
          </Button>
        </div>
      ) : (
        <>
          <ol data-testid="review-lines" className="flex flex-col rounded-tile border-3 border-ink bg-white px-5">
            {lines.map((l) => {
              const item = items.get(l.itemId)!;
              return (
                <li key={l.itemId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-hairline py-4 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-display text-kiosk-body font-extrabold">{item.name}</span>
                    <span className="text-kiosk-small text-ink-muted tabular-nums">{money(item.priceMyr)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className={styles.stepper}>
                      <button type="button" aria-label={t('decrease', { name: item.name })} onClick={() => basket.set(l.itemId, l.quantity - 1)}>
                        −
                      </button>
                      <output aria-live="polite">{l.quantity}</output>
                      <button
                        type="button"
                        aria-label={t('increase', { name: item.name })}
                        disabled={l.quantity >= MAX_PER_ITEM || !basket.canAdd(l.itemId)}
                        onClick={() => basket.set(l.itemId, l.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <Button variant="ghost" size="kiosk" className="min-h-14! px-3!" onClick={() => basket.remove(l.itemId)} aria-label={t('remove', { name: item.name })}>
                      ✕
                    </Button>
                    <span className="min-w-[6.5rem] text-end text-kiosk-body font-bold tabular-nums">{money(item.priceMyr * l.quantity)}</span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="flex items-baseline justify-between gap-4 text-kiosk-title font-semibold">
            <span>{t('total')}</span>
            <span data-testid="review-total" className="tabular-nums">
              {money(total)}
            </span>
          </p>
          <p className="text-kiosk-small text-ink-muted">{t('priceNote')}</p>

          {closedText ? (
            <p role="status" className="rounded-tile border-3 border-ink bg-butter p-4 text-kiosk-body font-bold">
              {closedText}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceButton title={t('payPickup')} hint={t('payPickupHint')} disabled={!!closedText} onClick={onPayPickup} tone="bg-peach" />
            <ChoiceButton title={t('stayingHere')} hint={t('stayingHereHint')} disabled={!!closedText} onClick={onStaying} tone="bg-butter" />
          </div>
        </>
      )}
    </section>
  );
}

/** A big two-line choice: the title is the button's name, the hint explains it. */
export function ChoiceButton({
  title,
  hint,
  onClick,
  disabled = false,
  tone = 'bg-white',
  pressed,
}: {
  title: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-describedby={undefined}
      className={`press flex min-h-[96px] flex-col items-start justify-center gap-1 rounded-tile px-6 py-4 text-start disabled:opacity-60 ${pressed ? 'bg-sage' : tone}`}
    >
      <span className="font-display text-kiosk-body font-extrabold">{title}</span>
      {hint ? (
        <span aria-hidden="true" className="text-kiosk-small text-ink-muted">
          {hint}
        </span>
      ) : null}
    </button>
  );
}
