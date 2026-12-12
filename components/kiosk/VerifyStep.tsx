'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';
import type { StaySummary } from '@/lib/db/reservations';
import { kioskFetch } from '@/lib/kiosk/api';
import { ManualLookupForm } from './ManualLookupForm';
import { QrScanner } from './QrScanner';
import { ScannerInput } from './ScannerInput';
import { useErrorText } from './useErrorText';

type LookupBody = { method: 'qr'; token: string } | { method: 'manual'; email: string; bookingId: string };

/** Booking verification shared by check-in, check-out and in-stay actions: camera QR, scanner burst, or email + booking ID. */
export function VerifyStep({ purpose, onVerified }: { purpose: 'checkin' | 'checkout' | 'instay'; onVerified: (stay: StaySummary) => void }) {
  const t = useTranslations('kiosk.verify');
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const inFlight = useRef(false);
  const lastQr = useRef<{ token: string; at: number } | null>(null);

  const lookup = useCallback(
    async (body: LookupBody) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusy(true);
      setError(null);
      const res = await kioskFetch<{ stay: StaySummary }>('/api/kiosk/lookup', {
        method: 'POST',
        body: JSON.stringify({ purpose, ...body }),
      });
      inFlight.current = false;
      setBusy(false);
      if (res.ok) onVerified(res.data.stay);
      else setError(errorText(res));
    },
    [purpose, onVerified, errorText],
  );

  const onQr = useCallback(
    (raw: string) => {
      const now = Date.now();
      if (lastQr.current && lastQr.current.token === raw && now - lastQr.current.at < 3000) return;
      lastQr.current = { token: raw, at: now };
      setFormKey((k) => k + 1); // a scan clears anything half-typed in the form
      void lookup({ method: 'qr', token: raw });
    },
    [lookup],
  );

  return (
    <div className="flex flex-col gap-8">
      <ScannerInput onScan={onQr} />
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-kiosk-body font-semibold">{t('scanTitle')}</h2>
          <p className="text-kiosk-small text-ink-muted">{t('scanHint')}</p>
        </div>
        <QrScanner onResult={onQr} />
      </section>
      {error ? (
        <p role="alert" className="border-s-4 border-status-cancelled ps-4 text-kiosk-body text-status-cancelled">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-4 text-kiosk-small text-ink-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        {t('or')}
        <span className="h-px flex-1 bg-hairline" />
      </div>
      <ManualLookupForm
        key={formKey}
        busy={busy}
        onSubmit={(email, bookingId) => void lookup({ method: 'manual', email, bookingId })}
      />
    </div>
  );
}
