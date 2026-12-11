'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

type CameraState = 'starting' | 'ready' | 'unavailable';

/**
 * Live QR scanning with the FRONT camera (the iPad faces the guest), mirrored
 * so it behaves like a mirror. If the camera is denied or missing, the guest
 * is told to use the scanner or the form instead.
 */
export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const t = useTranslations('kiosk.verify');
  const videoRef = useRef<HTMLVideoElement>(null);
  const onResultRef = useRef(onResult);
  const [state, setState] = useState<CameraState>('starting');

  useEffect(() => {
    onResultRef.current = onResult;
  });

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia || !videoRef.current) {
        setState('unavailable');
        return;
      }
      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: 'user' }, audio: false },
          videoRef.current,
          (result) => {
            if (result) onResultRef.current(result.getText());
          },
        );
        if (cancelled) controls.stop();
        else {
          stop = () => controls.stop();
          setState('ready');
        }
      } catch {
        if (!cancelled) setState('unavailable');
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden border border-ink bg-surface">
        <video
          ref={videoRef}
          aria-label={t('cameraLabel')}
          muted
          playsInline
          className={`size-full -scale-x-100 object-cover ${state === 'ready' ? '' : 'invisible'}`}
        />
        {state !== 'ready' ? (
          // The status line below carries the message; the frame only shows a camera glyph.
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-ink-muted">
            <svg viewBox="0 0 24 24" className={state === 'starting' ? 'size-16 animate-pulse' : 'size-16'} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8.5h3l1.5-2h9l1.5 2h3v10H3z" />
              <circle cx="12" cy="13" r="3.5" />
              {state === 'unavailable' ? <path d="M4 4l16 16" /> : null}
            </svg>
          </span>
        ) : (
          <span aria-hidden="true" className="absolute inset-[18%] border-2 border-paper/90" />
        )}
      </div>
      <p role="status" className="flex items-center gap-2 text-kiosk-small">
        <span aria-hidden="true" className={`size-3 rounded-full ${state === 'ready' ? 'bg-status-checked-in' : 'bg-hairline'}`} />
        {state === 'ready' ? t('scannerReady') : state === 'unavailable' ? t('cameraUnavailable') : t('cameraStarting')}
      </p>
    </div>
  );
}
