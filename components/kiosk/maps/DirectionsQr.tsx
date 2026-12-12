'use client';

import { useTranslations } from 'next-intl';
import { QrCodeClient } from '@/components/ui/QrCodeClient';

/** Hands the route to the guest's phone: the QR, the same link written out, and the address. */
export function DirectionsQr({ url, address, size = 220 }: { url: string; address?: string; size?: number }) {
  const t = useTranslations('kiosk.route');
  return (
    <section className="flex flex-col items-center gap-3 rounded-tile border-3 border-ink bg-butter p-5 text-center">
      <h2 className="text-kiosk-body font-bold">{t('qrTitle')}</h2>
      <QrCodeClient value={url} label={t('qrLabel')} size={size} />
      <p className="text-kiosk-small">{t('qrHint')}</p>
      <p data-testid="directions-link" className="break-all text-[13px] leading-snug text-ink-muted">
        {url.replace('https://www.', '')}
      </p>
      {address ? (
        <p data-testid="directions-address" className="text-kiosk-small">
          <b>{t('address')}:</b> {address}
        </p>
      ) : null}
    </section>
  );
}
