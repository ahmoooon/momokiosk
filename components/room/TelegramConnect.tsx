'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { QrCodeClient } from '@/components/ui/QrCodeClient';

/** "Get updates on Telegram": makes a one-time link, then shows it as a button and a QR. */
export function TelegramConnect({ roomToken }: { roomToken: string }) {
  const t = useTranslations('room.notify');
  const [state, setState] = useState<{ step: 'idle' | 'busy' | 'error' } | { step: 'ready'; url: string }>({ step: 'idle' });

  const start = async () => {
    setState({ step: 'busy' });
    try {
      const res = await fetch('/api/room/telegram', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomToken }) });
      const body = (await res.json()) as { url?: string };
      setState(res.ok && body.url ? { step: 'ready', url: body.url } : { step: 'error' });
    } catch {
      setState({ step: 'error' });
    }
  };

  if (state.step === 'ready') {
    return (
      <div className="flex flex-col items-start gap-3">
        <ButtonLink href={state.url} target="_blank" rel="noopener" data-testid="telegram-link">
          {t('telegramButton')}
        </ButtonLink>
        <p className="text-sm text-ink-muted">{t('telegramHint')}</p>
        <QrCodeClient value={state.url} label={t('telegramQr')} size={160} />
        <p className="text-sm text-ink-muted">{t('telegramExpires')}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={() => void start()} disabled={state.step === 'busy'} aria-busy={state.step === 'busy'}>
        {t('telegramButton')}
      </Button>
      {state.step === 'error' ? <p role="alert" className="font-bold">{t('linkFailed')}</p> : null}
    </div>
  );
}
