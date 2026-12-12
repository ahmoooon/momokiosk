'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { setLocale } from '@/lib/i18n/client';
import { LOCALES, LOCALE_META, isLocale } from '@/lib/i18n/locales';

/**
 * Language pill that grows a 16-language menu (2 columns of 56 px rows) from
 * its corner. Escape or a tap outside closes it; choosing a language switches
 * at once.
 */
export function LanguageMenu({ tone }: { tone: 'onPhoto' | 'onCream' }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const current = isLocale(locale) ? locale : 'en';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        pill.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pillTone =
    tone === 'onPhoto'
      ? 'border-cream/85 text-cream aria-expanded:bg-cream aria-expanded:text-ink active:bg-cream/25'
      : 'border-ink bg-cream text-ink aria-expanded:bg-butter active:bg-butter';

  return (
    <div ref={wrap} className="relative">
      <button
        ref={pill}
        type="button"
        aria-label={t('language')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-14 items-center gap-2 rounded-full border-2 px-5 text-kiosk-small font-bold transition-colors duration-150 ${pillTone}`}
      >
        <span aria-hidden="true">{LOCALE_META[current].endonym}</span>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
          <path d="M2 5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </button>
      <div
        role="menu"
        aria-label={t('language')}
        hidden={!open}
        className="lang-menu absolute end-0 top-[calc(100%+12px)] z-30 grid w-[min(34rem,calc(100vw-4rem))] origin-top-right grid-cols-2 gap-1 rounded-tile border-3 border-ink bg-cream p-2 text-ink shadow-slab rtl:origin-top-left"
      >
        {LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            role="menuitemradio"
            aria-checked={current === l}
            lang={l}
            dir={LOCALE_META[l].dir}
            onClick={() => {
              setOpen(false);
              if (l === current) return;
              setLocale(l);
              router.refresh();
            }}
            className="flex min-h-14 items-center rounded-[14px] px-4 text-start text-kiosk-small font-bold transition-colors duration-150 aria-checked:bg-butter active:bg-sage hover:bg-sage/35 aria-checked:hover:bg-butter"
          >
            {LOCALE_META[l].endonym}
          </button>
        ))}
      </div>
    </div>
  );
}
