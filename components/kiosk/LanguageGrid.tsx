'use client';

import { LOCALES, LOCALE_META, type Locale } from '@/lib/i18n/locales';

/** 16 languages, each labelled in its own script (4 × 4 on portrait screens). */
export function LanguageGrid({
  label,
  current,
  onSelect,
}: {
  label: string;
  current?: Locale;
  onSelect: (l: Locale) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          dir={LOCALE_META[l].dir}
          aria-pressed={current === l}
          onClick={() => onSelect(l)}
          className={
            'min-h-16 border px-3 py-3 text-kiosk-small font-medium transition-colors duration-150 ' +
            (current === l
              ? 'border-ink bg-ink text-paper'
              : 'border-hairline bg-paper text-ink active:bg-surface hover:border-ink')
          }
        >
          {LOCALE_META[l].endonym}
        </button>
      ))}
    </div>
  );
}
