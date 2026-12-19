'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { KeycardSimulator, type CheckInSuccess } from '@/components/kiosk/KeycardSimulator';
import { useKioskBack, useReturnToWelcome } from '@/components/kiosk/KioskShell';
import { StayDetails } from '@/components/kiosk/StayDetails';
import { useErrorText } from '@/components/kiosk/useErrorText';
import { VerifyStep } from '@/components/kiosk/VerifyStep';
import { Button } from '@/components/ui/Button';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import type { StaySummary } from '@/lib/db/reservations';
import { kioskFetch } from '@/lib/kiosk/api';
import { DONE_AUTO_RETURN_MS } from '@/lib/kiosk/config';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { setNavDirection } from '@/lib/kiosk/nav-direction';

type State =
  | { step: 'verify' }
  | { step: 'details'; stay: StaySummary }
  | { step: 'keycard'; stay: StaySummary }
  | { step: 'done'; result: CheckInSuccess }
  | { step: 'error'; message: string; leaving: boolean };

const SESSION_EXPIRED_RETURN_MS = 3000;
const noSubscribe = () => () => {};

/** Check-in: verify → details → keycard → done (spec §6.6, §6.11). */
export default function CheckInPage() {
  const t = useTranslations();
  const router = useRouter();
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => '');
  const errorText = useErrorText();
  const [state, setState] = useState<State>({ step: 'verify' });
  const returnToWelcome = useReturnToWelcome();
  const returnTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(returnTimer.current), []);
  const returnToWelcomeIn = useCallback(
    (ms: number) => {
      window.clearTimeout(returnTimer.current);
      // Scheduled from the handler (not an effect) so the return is guaranteed.
      returnTimer.current = window.setTimeout(returnToWelcome, ms);
    },
    [returnToWelcome],
  );

  const endSession = useCallback(() => kioskFetch('/api/kiosk/session', { method: 'DELETE' }), []);
  const leave = useCallback(
    async (to: string) => {
      await endSession();
      setNavDirection('back');
      router.replace(to);
    },
    [endSession, router],
  );

  const backToVerify = useCallback(() => {
    void endSession();
    setState({ step: 'verify' });
  }, [endSession]);
  useKioskBack(state.step === 'details' ? backToVerify : null);

  const onVerified = useCallback((stay: StaySummary) => setState({ step: 'details', stay }), []);

  const encode = useCallback(async () => {
    const res = await kioskFetch<CheckInSuccess>('/api/kiosk/checkin', { method: 'POST' });
    if (!res.ok && res.error === 'session_expired') {
      setState({ step: 'error', message: errorText(res), leaving: true });
      returnToWelcomeIn(SESSION_EXPIRED_RETURN_MS);
    } else if (!res.ok && res.error !== 'network' && res.error !== 'server_error') {
      setState({ step: 'error', message: errorText(res), leaving: false });
    }
    return res;
  }, [errorText, returnToWelcomeIn]);

  return (
    <KioskPage>
    <div className="flex flex-col gap-8">
      <h1 className="text-sign font-bold">{t('kiosk.checkin.title')}</h1>

      {state.step === 'verify' ? <VerifyStep purpose="checkin" onVerified={onVerified} /> : null}

      {/* Walk-ins book on their own phone; the kiosk never creates bookings (brief). */}
      {state.step === 'verify' && origin ? (
        <div className="grid items-center gap-6 rounded-card border-3 border-ink bg-white p-6 sm:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-2">
            <h2 className="text-kiosk-title font-semibold">{t('kiosk.checkin.noBookingTitle')}</h2>
            <p className="text-kiosk-body text-ink-muted">{t('kiosk.checkin.noBookingHint')}</p>
          </div>
          <QrCodeClient value={`${origin}/book`} label={t('kiosk.checkin.noBookingQrLabel')} size={160} />
        </div>
      ) : null}

      {state.step === 'details' ? (
        <StayDetails
          stay={state.stay}
          onConfirm={() => setState({ step: 'keycard', stay: state.stay })}
          onNotMe={() => void leave('/kiosk')}
        />
      ) : null}

      {state.step === 'keycard' ? (
        <KeycardSimulator
          onEncode={encode}
          onDone={(result) => {
            setState({ step: 'done', result });
            returnToWelcomeIn(DONE_AUTO_RETURN_MS);
          }}
          onCancel={() => void leave('/kiosk')}
        />
      ) : null}

      {state.step === 'done' ? (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <p className="self-start rounded-full border-2 border-ink bg-sage px-4 py-1 text-kiosk-small font-bold">{t('kiosk.keycard.ready')}</p>
            <h2 className="text-kiosk-title font-semibold">
              {t('kiosk.checkin.doneTitle', { firstName: state.result.firstName })}
            </h2>
            <p className="text-kiosk-body text-ink-muted">{t('kiosk.checkin.doneIntro')}</p>
            <p role="status" className="text-kiosk-small text-ink-muted">
              {t('common.autoReturn')}
            </p>
          </div>
          <div className="grid items-center gap-6 rounded-card border-3 border-ink bg-butter p-6 shadow-slab sm:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-1">
              <p className="text-kiosk-small font-bold">{t('kiosk.checkin.room')}</p>
              <p data-testid="room-number" className="font-display text-[clamp(4rem,2rem+8vw,7rem)] leading-none font-extrabold tracking-tight tabular-nums">
                {state.result.roomNumber}
              </p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <QrCodeClient value={state.result.roomUrl} label={t('kiosk.checkin.roomLinkLabel')} size={180} />
              <p className="max-w-48 text-center text-kiosk-small">{t('kiosk.checkin.roomLinkHint')}</p>
            </div>
          </div>
          <Button size="kiosk" onClick={returnToWelcome} className="w-full">
            {t('common.done')}
          </Button>
        </div>
      ) : null}

      {state.step === 'error' ? (
        <div role="alert" className="flex flex-col gap-6 rounded-tile border-3 border-peach bg-white p-6">
          <p className="text-kiosk-body">{state.message}</p>
          {state.leaving ? (
            <p className="text-kiosk-small text-ink-muted">{t('kiosk.checkin.sessionEnded')}</p>
          ) : (
            <Button size="kiosk" onClick={() => void leave('/kiosk')} className="self-start">
              {t('common.startAgain')}
            </Button>
          )}
        </div>
      ) : null}
    </div>
    </KioskPage>
  );
}
