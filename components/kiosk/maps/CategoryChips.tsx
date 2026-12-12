'use client';

import { useTranslations } from 'next-intl';
import { CATEGORIES, type Category } from '@/lib/maps/categories';

/** One chip at a time (a radio group); none is checked while typed text is the search. */
export function CategoryChips({ value, onChange }: { value: Category | null; onChange: (c: Category) => void }) {
  const t = useTranslations('kiosk.discover');
  return (
    <div role="radiogroup" aria-label={t('chipsLabel')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-1 pb-2">
      {CATEGORIES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          onClick={() => onChange(c)}
          className={`press press-sm min-h-14 flex-none rounded-full px-5 text-kiosk-small font-bold ${value === c ? 'bg-ink text-cream' : 'bg-cream'}`}
        >
          {t(`chips.${c}`)}
        </button>
      ))}
    </div>
  );
}
