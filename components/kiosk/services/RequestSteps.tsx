'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { NOTES_MAX, REQUEST_CATEGORIES, REQUEST_ITEMS, type RequestCategory } from '@/lib/rules/requests';

const stepTitle = 'text-kiosk-title font-semibold [font-stretch:87.5%]';

/** Step 1: the six things a guest can ask for. */
export function ItemGrid({ onPick }: { onPick: (c: RequestCategory) => void }) {
  const t = useTranslations('kiosk.services');
  return (
    <section className="flex flex-col gap-6">
      <h2 className={stepTitle}>{t('chooseItem')}</h2>
      <ul className="grid grid-cols-2 gap-2">
        {REQUEST_CATEGORIES.map((c) => (
          <li key={c}>
            <button
              type="button"
              onClick={() => onPick(c)}
              className="flex min-h-28 w-full flex-col items-start justify-center gap-1 border border-hairline bg-paper p-5 text-start transition-colors duration-150 active:bg-surface hover:bg-surface"
            >
              <span className="text-kiosk-body font-semibold">{t(`items.${c}.label`)}</span>
              <span className="text-kiosk-small text-ink-muted">{t(`items.${c}.hint`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Step 2 (towels, water, toiletries only): − n + within the item's range. */
export function QuantityStep({
  category,
  value,
  onChange,
  onNext,
}: {
  category: RequestCategory;
  value: number;
  onChange: (n: number) => void;
  onNext: () => void;
}) {
  const t = useTranslations('kiosk.services');
  const range = REQUEST_ITEMS[category].quantity!;
  const stepper =
    'inline-flex size-16 items-center justify-center rounded-control border border-ink text-kiosk-title font-semibold ' +
    'transition-colors duration-150 active:bg-surface hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <section className="flex flex-col gap-8">
      <h2 className={stepTitle}>{t('quantityTitle')}</h2>
      <p className="text-kiosk-body text-ink-muted">{t(`items.${category}.label`)}</p>
      <div role="group" aria-label={t('quantityLabel')} className="flex items-center gap-6">
        <button type="button" className={stepper} aria-label={t('decrease')} disabled={value <= range.min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <output data-testid="quantity" aria-live="polite" className="min-w-16 text-center text-sign font-bold tabular-nums">
          {value}
        </output>
        <button type="button" className={stepper} aria-label={t('increase')} disabled={value >= range.max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
      <Button size="kiosk" className="w-full" onClick={onNext}>
        {t('next')}
      </Button>
    </section>
  );
}

/** Step 3: optional notes (required for maintenance and other). */
export function NotesStep({
  category,
  value,
  showRequired,
  onChange,
  onNext,
}: {
  category: RequestCategory;
  value: string;
  showRequired: boolean;
  onChange: (v: string) => void;
  onNext: () => void;
}) {
  const t = useTranslations('kiosk.services');
  const required = REQUEST_ITEMS[category].notesRequired;
  return (
    <section className="flex flex-col gap-6">
      <h2 className={stepTitle}>{t('notesTitle')}</h2>
      <div className="flex flex-col gap-2">
        <label htmlFor="request-notes" className="text-kiosk-body font-semibold">
          {t('notesLabel')} {required ? null : <span className="font-normal text-ink-muted">({t('notesOptional')})</span>}
        </label>
        <textarea
          id="request-notes"
          value={value}
          maxLength={NOTES_MAX}
          rows={4}
          required={required}
          aria-invalid={showRequired || undefined}
          aria-describedby={showRequired ? 'request-notes-error' : undefined}
          placeholder={t(`notesPlaceholder.${category}`)}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-control border border-ink p-4 text-kiosk-body"
        />
        {showRequired ? (
          <p id="request-notes-error" role="alert" className="text-kiosk-small text-status-cancelled">
            {t('notesRequired')}
          </p>
        ) : null}
      </div>
      <Button size="kiosk" className="w-full" onClick={onNext}>
        {t('next')}
      </Button>
    </section>
  );
}
