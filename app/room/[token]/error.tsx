'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

/** The room page failed to load: explain and offer Try again. */
export default function RoomError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations('kiosk.errorPage');
  const tCommon = useTranslations('common');
  useEffect(() => {
    console.error('room page failed:', (error as Error)?.message);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <div role="alert" className="flex flex-col gap-5 rounded-tile border-3 border-ink bg-white p-6">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p>{t('roomBody')}</p>
        <Button onClick={() => retry()}>{tCommon('retry')}</Button>
      </div>
    </main>
  );
}
