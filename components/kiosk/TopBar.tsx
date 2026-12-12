'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackIcon } from '@/components/icons/BackIcon';
import { GlobeIcon } from '@/components/icons/GlobeIcon';
import { HomeIcon } from '@/components/icons/HomeIcon';
import { Modal } from '@/components/ui/Modal';
import { setLocale } from '@/lib/i18n/client';
import { kioskFetch } from '@/lib/kiosk/api';
import { LOCALE_META, isLocale } from '@/lib/i18n/locales';
import { LanguageGrid } from './LanguageGrid';

const control =
  'inline-flex min-h-14 items-center gap-2 rounded-control px-4 text-kiosk-small font-medium text-ink ' +
  'transition-colors duration-150 active:bg-surface hover:bg-surface';

/** Always-visible kiosk navigation: Home, Back (when there is a previous step), Language. */
export function TopBar({
  onBack,
  guest,
  onEndGuest,
  onHome,
}: {
  onBack?: () => void;
  guest?: { roomNumber: string } | null;
  onEndGuest?: () => void;
  onHome?: () => void;
}) {
  const t = useTranslations('common');
  const tChip = useTranslations('kiosk.guestChip');
  const locale = useLocale();
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const current = isLocale(locale) ? locale : 'en';

  return (
    <header className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-2">
      <nav className="flex items-center gap-1">
        <Link
          href="/kiosk/home"
          className={control}
          onClick={() => (onHome ? onHome() : void kioskFetch('/api/kiosk/session', { method: 'DELETE', keepalive: true }))}
        >
          <HomeIcon className="size-6" />
          {t('home')}
        </Link>
        {onBack ? (
          <button type="button" onClick={onBack} className={control}>
            <BackIcon className="size-6 rtl:-scale-x-100" />
            {t('back')}
          </button>
        ) : null}
      </nav>
      <div className="flex items-center gap-1">
        {guest ? (
          <span data-testid="guest-chip" className="inline-flex min-h-14 items-center gap-1 rounded-control border border-ink ps-4 text-kiosk-small font-semibold">
            {tChip('label', { room: guest.roomNumber })}
            <button type="button" onClick={onEndGuest} className={control}>
              {tChip('end')}
            </button>
          </span>
        ) : null}
        <button type="button" onClick={() => setPicking(true)} className={control} aria-label={t('language')}>
          <GlobeIcon className="size-6" />
          <span aria-hidden="true">{LOCALE_META[current].endonym}</span>
        </button>
      </div>
      <Modal open={picking} onClose={() => setPicking(false)} title={t('chooseLanguageTitle')}>
        <LanguageGrid
          label={t('chooseLanguageTitle')}
          current={current}
          onSelect={(l) => {
            setLocale(l);
            setPicking(false);
            router.refresh();
          }}
        />
        <button type="button" onClick={() => setPicking(false)} className={`${control} self-end border border-ink`}>
          {t('close')}
        </button>
      </Modal>
    </header>
  );
}
