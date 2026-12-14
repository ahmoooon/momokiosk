'use client';

import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';
import { playDetectBeep, playSuccessBeeps, unlockAudio } from '@/lib/kiosk/audio';
import { deviceStorage, QR_INPUTS, readQrInput, writeQrInput, type QrInput } from '@/lib/kiosk/device-prefs';

type FsDocument = Document & { webkitFullscreenEnabled?: boolean };
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => void };

const noSubscribe = () => () => {};
const canFullscreen = () => Boolean(document.fullscreenEnabled || (document as FsDocument).webkitFullscreenEnabled);

export function DeviceSettings() {
  const t = useTranslations('staff.device');
  const stored = useSyncExternalStore(noSubscribe, () => readQrInput(deviceStorage()), () => null);
  const [chosen, setChosen] = useState<QrInput | null>(null);
  const qr = chosen ?? stored;
  const [saved, setSaved] = useState(false);
  const [sound, setSound] = useState<'idle' | 'playing' | 'blocked'>('idle');
  const fullscreen = useSyncExternalStore(noSubscribe, canFullscreen, () => true);

  const choose = (v: QrInput) => {
    const s = deviceStorage();
    if (s) writeQrInput(s, v);
    setChosen(v);
    setSaved(true);
  };

  const testSound = async () => {
    // Unlock inside the tap: iOS allows audio only after a user gesture.
    if (!(await unlockAudio())) return setSound('blocked');
    setSound('playing');
    playDetectBeep();
    setTimeout(playSuccessBeeps, 600);
  };

  const goFullscreen = () => {
    const el = document.documentElement as FsElement;
    if (el.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
    else el.webkitRequestFullscreen?.();
  };

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-white p-6">
        <legend className="px-2 text-xl font-bold">{t('qr.label')}</legend>
        {qr === null ? null : (
          <div className="flex flex-wrap gap-3">
            {QR_INPUTS.map((v) => (
              <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border-2 border-ink px-4 has-[:checked]:bg-butter">
                <input type="radio" name="qr-input" value={v} checked={qr === v} onChange={() => choose(v)} className="size-5" />
                {t(`qr.${v}`)}
              </label>
            ))}
          </div>
        )}
        <p className="text-sm text-ink-muted">{t('qr.hint')}</p>
        <p role="status" className={saved ? 'font-semibold' : 'sr-only'}>
          {saved ? t('saved') : null}
        </p>
      </fieldset>

      <section className="flex flex-col items-start gap-3 rounded-tile border-3 border-ink bg-white p-6">
        <h2 className="text-xl font-bold">{t('sound.title')}</h2>
        <Button onClick={() => void testSound()}>{t('sound.button')}</Button>
        <p data-testid="sound-result" aria-live="polite">
          {sound === 'playing' ? t('sound.playing') : sound === 'blocked' ? t('sound.blocked') : null}
        </p>
      </section>

      <section className="flex flex-col items-start gap-3 rounded-tile border-3 border-ink bg-white p-6">
        <h2 className="text-xl font-bold">{t('fullscreen.title')}</h2>
        {fullscreen ? <Button onClick={goFullscreen}>{t('fullscreen.button')}</Button> : <p>{t('fullscreen.unsupported')}</p>}
      </section>
    </div>
  );
}
