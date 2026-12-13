'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FakePayment } from '@/components/FakePayment';
import { useKioskBack, useReturnToWelcome } from '@/components/kiosk/KioskShell';
import { useErrorText } from '@/components/kiosk/useErrorText';
import { VerifyStep } from '@/components/kiosk/VerifyStep';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import type { CheckoutSummary } from '@/lib/db/reservations';
import { DAY_FORMAT, MONEY_FORMAT, dayToDate } from '@/lib/i18n/format';
import { kioskFetch, type KioskResult } from '@/lib/kiosk/api';
import { DONE_AUTO_RETURN_MS } from '@/lib/kiosk/config';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { setNavDirection } from '@/lib/kiosk/nav-direction';

type State =
  | { step: 'verify' }
  | { step: 'loading' }
  | { step: 'summary'; summary: CheckoutSummary; submitting: boolean }
  | { step: 'done'; firstName: string }
  | { step: 'error'; message: string; leaving: boolean };

const SESSION_EXPIRED_RETURN_MS = 3000;

/** Check-out: verify → summary → demo payment if anything is owed → done (spec §6.7). */
export default function CheckOutPage() {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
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
  useKioskBack(state.step === 'summary' && !state.submitting ? backToVerify : null);

  const fail = useCallback(
    (res: Extract<KioskResult<unknown>, { ok: false }>) => {
      const leaving = res.error === 'session_expired';
      setState({ step: 'error', message: errorText(res), leaving });
      if (leaving) returnToWelcomeIn(SESSION_EXPIRED_RETURN_MS);
    },
    [errorText, returnToWelcomeIn],
  );

  const onVerified = useCallback(async () => {
    setState({ step: 'loading' });
    const res = await kioskFetch<CheckoutSummary>('/api/kiosk/checkout');
    if (res.ok) setState({ step: 'summary', summary: res.data, submitting: false });
    else fail(res);
  }, [fail]);

  const settle = useCallback(
    async (summary: CheckoutSummary, paid: boolean) => {
      setState({ step: 'summary', summary, submitting: true });
      const res = await kioskFetch<{ ok: true }>('/api/kiosk/checkout', { method: 'POST', body: JSON.stringify({ paid }) });
      if (!res.ok) return fail(res);
      setState({ step: 'done', firstName: summary.firstName });
      returnToWelcomeIn(DONE_AUTO_RETURN_MS);
    },
    [fail, returnToWelcomeIn],
  );

  const money = (n: number) => format.number(n, MONEY_FORMAT);
  const row = 'flex flex-col gap-1 border-b border-hairline py-4';

  return (
    <KioskPage>
    <div className="flex flex-col gap-8">
      <h1 className="text-sign font-bold">{t('kiosk.checkout.title')}</h1>

      {state.step === 'verify' ? <VerifyStep purpose="checkout" onVerified={() => void onVerified()} /> : null}

      {state.step === 'loading' ? <LoadingState /> : null}

      {state.step === 'summary' ? (
        <div className="flex flex-col gap-8">
          <h2 className="text-kiosk-title font-semibold">
            {t('kiosk.checkout.summaryTitle', { firstName: state.summary.firstName })}
          </h2>
          <dl className="grid grid-cols-2 gap-x-6 rounded-card border-3 border-ink bg-cream px-6 py-2 shadow-slab">
            <div className={row}>
              <dt className="text-kiosk-small text-ink-muted">{t('kiosk.checkout.room')}</dt>
              <dd data-testid="room-number" className="font-display text-kiosk-title font-extrabold tabular-nums">
                {state.summary.roomNumber}
              </dd>
            </div>
            <div className={row}>
              <dt className="text-kiosk-small text-ink-muted">{t('kiosk.checkout.nights')}</dt>
              <dd className="text-kiosk-body tabular-nums">{state.summary.nights}</dd>
            </div>
            <div className={`${row} col-span-2`}>
              <dt className="text-kiosk-small text-ink-muted">{t('kiosk.checkout.dates')}</dt>
              <dd className="text-kiosk-body">
                {format.dateTime(dayToDate(state.summary.arrival), DAY_FORMAT)} –{' '}
                {format.dateTime(dayToDate(state.summary.departure), DAY_FORMAT)}
              </dd>
            </div>
          </dl>

          {state.summary.balanceMyr > 0 ? (
            <div className="flex flex-col gap-6">
              <section aria-labelledby="charges-h" className="flex flex-col">
                <h3 id="charges-h" className="pb-2 text-kiosk-body font-semibold">
                  {t('kiosk.checkout.chargesTitle')}
                </h3>
                <ul className="rounded-tile border-3 border-ink bg-white px-5">
                  {state.summary.lines.map((line, i) => (
                    <li key={i} className="flex justify-between gap-4 border-b border-hairline py-3 text-kiosk-body">
                      <span>{line.name}</span>
                      <span className="tabular-nums">{money(line.amountMyr)}</span>
                    </li>
                  ))}
                </ul>
                <p className="flex justify-between gap-4 py-3 text-kiosk-body font-semibold">
                  <span>{t('kiosk.checkout.balance')}</span>
                  <span data-testid="balance" dir="ltr" className="tabular-nums">
                    {t('kiosk.checkout.amount', { amount: money(state.summary.balanceMyr) })}
                  </span>
                </p>
              </section>
              <FakePayment size="kiosk" amountMyr={state.summary.balanceMyr} onSuccess={() => settle(state.summary, true)} />
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <p className="text-kiosk-body text-ink-muted">{t('kiosk.checkout.noCharges')}</p>
              <Button
                size="kiosk"
                className="w-full"
                disabled={state.submitting}
                aria-busy={state.submitting}
                onClick={() => void settle(state.summary, false)}
              >
                {state.submitting ? t('kiosk.checkout.paying') : t('kiosk.checkout.confirm')}
              </Button>
            </div>
          )}
        </div>
      ) : null}

      {state.step === 'done' ? (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h2 className="text-kiosk-title font-semibold">
              {t('kiosk.checkout.doneTitle', { firstName: state.firstName })}
            </h2>
            <p className="text-kiosk-body text-ink-muted">{t('kiosk.checkout.doneIntro')}</p>
            <p role="status" className="text-kiosk-small text-ink-muted">
              {t('common.autoReturn')}
            </p>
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
