'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { ApiErrorCode } from '@/lib/api-errors';
import { isAudioRunning, playDetectBeep, playSuccessBeeps, unlockAudio } from '@/lib/kiosk/audio';
import { KEYCARD_ENCODE_MS } from '@/lib/kiosk/config';

export type CheckInSuccess = { roomNumber: string; roomUrl: string; firstName: string };
type EncodeResult = { ok: true; data: CheckInSuccess } | { ok: false; error: ApiErrorCode };
type Phase = 'idle' | 'detecting' | 'encoding' | 'success' | 'failed';

const LED: Record<Phase, string> = {
  idle: '#fff8ec',
  detecting: '#fbce81',
  encoding: '#f59b7e',
  success: '#94a497',
  failed: '#a8432a',
};

/** The key card button: peach to start, butter while busy, sage when the card is ready. */
const BUTTON: Record<Phase, 'primary' | 'butter' | 'sage'> = {
  idle: 'primary',
  detecting: 'butter',
  encoding: 'butter',
  success: 'sage',
  failed: 'primary',
};

/**
 * Simulated keycard reader: Simulate scan → detect beep → ~3 s encoding →
 * onEncode() (the server marks checked_in) → double beep. Every sound has a
 * visual twin (LED + caption). Nothing is marked until onEncode succeeds.
 */
export function KeycardSimulator({
  onEncode,
  onDone,
  onCancel,
}: {
  onEncode: () => Promise<EncodeResult>;
  onDone: (d: CheckInSuccess) => void;
  onCancel: () => void;
}) {
  const t = useTranslations();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [caption, setCaption] = useState<'detect' | 'success' | null>(null);
  const [soundOff, setSoundOff] = useState(false);
  const running = useRef(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      timers.current.push(window.setTimeout(resolve, ms));
    });

  async function encode() {
    setPhase('encoding');
    setProgress(0);
    const started = Date.now();
    const tick = window.setInterval(() => setProgress(Math.min(100, ((Date.now() - started) / KEYCARD_ENCODE_MS) * 100)), 100);
    timers.current.push(tick);
    await sleep(KEYCARD_ENCODE_MS);
    window.clearInterval(tick);
    setProgress(100);
    const result = await onEncode();
    if (result.ok) {
      playSuccessBeeps();
      setCaption('success');
      setPhase('success');
      await sleep(1200);
      onDone(result.data);
    } else {
      setCaption(null);
      setPhase('failed');
    }
    running.current = false;
  }

  async function start() {
    if (running.current) return;
    running.current = true;
    // Inside the tap: unlock Web Audio (iOS) before any beep.
    setSoundOff(!(await unlockAudio()));
    setCaption(null);
    setPhase('detecting');
    await sleep(700);
    playDetectBeep();
    setCaption('detect');
    await sleep(500);
    await encode();
  }

  async function retry() {
    if (running.current) return;
    running.current = true;
    setSoundOff(!isAudioRunning());
    await encode();
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-kiosk-title font-semibold">{phase === 'success' ? t('kiosk.keycard.ready') : t('kiosk.keycard.title')}</h2>
        <p className="text-kiosk-body text-ink-muted">{t('kiosk.keycard.instruction')}</p>
      </div>

      <svg viewBox="0 0 320 240" role="img" aria-label={t('kiosk.keycard.readerLabel')} className="w-full max-w-md self-center">
        <defs>
          <clipPath id="keycard-corners">
            <rect x="124" y="4" width="72" height="120" rx="8" />
          </clipPath>
        </defs>
        <rect x="40" y="110" width="240" height="110" rx="22" fill="#26302a" />
        <rect x="70" y="124" width="180" height="10" rx="5" fill="#4f5c53" />
        <circle cx="250" cy="190" r="11" fill={LED[phase]} stroke="#fff8ec" strokeWidth="2" className={phase === 'encoding' || phase === 'detecting' ? 'loop animate-pulse' : ''} />
        {/* MoMo's own key card design (stamp rally artwork 1). */}
        <g className={`transition-transform duration-500 ${phase === 'idle' ? '' : 'translate-y-[34px]'}`}>
          <image href="/photos/momo-keycard.jpg" x="124" y="4" width="72" height="120" preserveAspectRatio="xMidYMid slice" clipPath="url(#keycard-corners)" />
          <rect x="124" y="4" width="72" height="120" rx="8" fill="none" stroke="#26302a" strokeWidth="3" />
        </g>
      </svg>

      <div className="flex min-h-14 flex-col gap-2" aria-live="polite">
        {caption ? (
          <p className="flex items-center gap-3 text-kiosk-body font-semibold">
            <span aria-hidden="true" className="size-4 rounded-full" style={{ background: caption === 'success' ? LED.success : LED.detecting }} />
            {caption === 'detect' ? t('kiosk.keycard.beepDetect') : t('kiosk.keycard.beepSuccess')}
          </p>
        ) : null}
        {phase === 'encoding' ? (
          <>
            <p className="text-kiosk-small text-ink-muted">{t('kiosk.keycard.encoding')}</p>
            <ProgressBar value={progress} label={t('kiosk.keycard.progressLabel')} />
          </>
        ) : null}
        {soundOff && phase !== 'idle' ? <p className="text-kiosk-small text-ink-muted">{t('kiosk.keycard.soundOff')}</p> : null}
      </div>

      {phase === 'failed' ? (
        <div role="alert" className="flex flex-col gap-4 rounded-tile border-3 border-peach bg-white p-6">
          <p className="text-kiosk-body">{t('kiosk.keycard.failed')}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button size="kiosk" variant="secondary" onClick={onCancel}>
              {t('common.cancel')}
            </Button>
            <Button size="kiosk" onClick={retry}>
              {t('common.retry')}
            </Button>
          </div>
        </div>
      ) : (
        <Button size="kiosk" variant={BUTTON[phase]} onClick={start} disabled={phase !== 'idle'} className="w-full transition-colors duration-300 disabled:opacity-100">
          {t('kiosk.keycard.simulate')}
        </Button>
      )}
      <p className="text-kiosk-small text-ink-muted">{t('kiosk.keycard.demo')}</p>
    </div>
  );
}
