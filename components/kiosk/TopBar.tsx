'use client';

import { useTranslations } from 'next-intl';
import { kioskFetch } from '@/lib/kiosk/api';
import { LanguageMenu } from './LanguageMenu';
import { NavLink } from './NavLink';

/** Inner kiosk screens: round Back (when there is a previous step) and Home, the guest chip, the language pill. */
export function TopBar({
  onBack,
  guest,
  onEndGuest,
  onHome,
  slotRef,
}: {
  onBack?: () => void;
  guest?: { roomNumber: string } | null;
  onEndGuest?: () => void;
  onHome?: () => void;
  slotRef?: (el: HTMLElement | null) => void;
}) {
  const t = useTranslations('common');
  const tChip = useTranslations('kiosk.guestChip');

  return (
    <header className="relative z-40 flex items-center justify-between gap-3 px-[clamp(1.5rem,4vw,3.5rem)] pt-6 pb-2">
      <nav className="flex items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label={t('back')} className="round-btn">
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" className="rtl:-scale-x-100">
              <path d="M16 5l-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
        <NavLink
          dir="back"
          href="/kiosk"
          aria-label={t('home')}
          className="round-btn"
          onClick={() => (onHome ? onHome() : void kioskFetch('/api/kiosk/session', { method: 'DELETE', keepalive: true }))}
        >
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 13 14 4l10 9" />
            <path d="M7 11v12h14V11" />
          </svg>
        </NavLink>
      </nav>
      <div className="flex items-center gap-3">
        {guest ? (
          <span data-testid="guest-chip" className="inline-flex min-h-14 items-center gap-2 rounded-full border-3 border-ink bg-butter ps-5 pe-1.5 text-kiosk-small font-bold">
            {tChip('label', { room: guest.roomNumber })}
            <button
              type="button"
              onClick={onEndGuest}
              className="min-h-11 rounded-full bg-ink px-4 text-cream transition-transform duration-150 active:scale-95"
            >
              {tChip('end')}
            </button>
          </span>
        ) : null}
        <div ref={slotRef} className="contents" />
        <LanguageMenu tone="onCream" />
      </div>
    </header>
  );
}
