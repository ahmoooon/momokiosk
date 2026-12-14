'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { Button, ButtonLink } from '@/components/ui/Button';

/** A kiosk page failed on the server: say so plainly and offer Try again or Home. */
export default function KioskError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations('kiosk.errorPage');
  const tCommon = useTranslations('common');
  useEffect(() => {
    console.error('kiosk page failed:', (error as Error)?.message);
  }, [error]);
  return (
    <KioskPage>
      <div role="alert" className="flex flex-col gap-6 rounded-tile border-3 border-ink bg-white p-8 shadow-slab">
        <h1 className="text-sign">{t('title')}</h1>
        <p className="text-kiosk-body">{t('body')}</p>
        <div className="flex flex-wrap gap-4">
          <Button size="kiosk" onClick={() => retry()}>
            {tCommon('retry')}
          </Button>
          <ButtonLink size="kiosk" variant="secondary" href="/kiosk">
            {t('home')}
          </ButtonLink>
        </div>
      </div>
    </KioskPage>
  );
}
