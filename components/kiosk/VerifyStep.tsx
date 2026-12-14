'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import type { StaySummary } from '@/lib/db/reservations';
import { kioskFetch } from '@/lib/kiosk/api';
import { deviceStorage, readQrInput } from '@/lib/kiosk/device-prefs';
import { ManualLookupForm } from './ManualLookupForm';
import { QrScanner } from './QrScanner';
import { ScannerInput } from './ScannerInput';
import { useErrorText } from './useErrorText';

type LookupBody = { method: 'qr'; token: string } | { method: 'manual'; email: string; bookingId: string };

/** Booking verification shared by check-in, check-out and in-stay actions: camera QR, scanner burst, or email + booking ID. */
const noSubscribe = () => () => {};

export function VerifyStep({ purpose, onVerified }: { purpose: 'checkin' | 'checkout' | 'instay'; onVerified: (stay: StaySummary) => void }) {
  const t = useTranslations('kiosk.verify');
  // Camera, scanner or both: chosen for this iPad on /staff/device.
  const qrInput = useSyncExternalStore(noSubscribe, () => readQrInput(deviceStorage()), () => 'both' as const);
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [found, setFound] = useState(false);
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
      if (res.ok) {
        // Let the camera card show the find (corners close, check draws) before moving on.
        setFound(true);
        const pause = matchMedia('(prefers-reduced-motion: reduce)').matches ? 250 : 650;
        const stay = res.data.stay;
        window.setTimeout(() => onVerified(stay), pause);
      }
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
      {qrInput !== 'camera' ? <ScannerInput onScan={onQr} /> : null}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-kiosk-title">{t('scanTitle')}</h2>
          <p className="text-kiosk-small text-ink-muted">{qrInput === 'scanner' ? t('scannerOnlyHint') : t('scanHint')}</p>
        </div>
        {qrInput !== 'scanner' ? <QrScanner onResult={onQr} found={found} /> : null}
      </section>
      {error ? (
        <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 text-kiosk-body font-bold text-ink">
          {error}
        </p>
      ) : null}
      <ManualLookupForm
        key={formKey}
        busy={busy}
        onSubmit={(email, bookingId) => void lookup({ method: 'manual', email, bookingId })}
      />
    </div>
  );
}
