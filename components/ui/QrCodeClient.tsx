'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

/** Client twin of QrCode for screens that are client state machines (kiosk done screens). */
export function QrCodeClient({ value, label, size = 200 }: { value: string; label: string; size?: number }) {
  const [svg, setSvg] = useState<{ value: string; markup: string } | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then((markup) => {
      if (alive) setSvg({ value, markup });
    });
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <figure data-qr-payload={value} aria-label={label} role="img" className="m-0 rounded-2xl border-3 border-ink bg-white p-2" style={{ width: size, height: size }}>
      {svg?.value === value ? (
        <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg.markup }} />
      ) : (
        <div className="size-full animate-pulse bg-surface" />
      )}
    </figure>
  );
}
