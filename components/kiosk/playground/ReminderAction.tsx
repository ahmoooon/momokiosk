'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useKioskBack, useKioskGuest } from '@/components/kiosk/KioskShell';
import { useErrorText } from '@/components/kiosk/useErrorText';
import { VerifyStep } from '@/components/kiosk/VerifyStep';
import { Button } from '@/components/ui/Button';
import { kioskFetch } from '@/lib/kiosk/api';

type State =
  | { step: 'idle' }
  | { step: 'verify' }
  | { step: 'saving' }
  | { step: 'saved'; already: boolean }
  | { step: 'ended' }
  | { step: 'gone' }
  | { step: 'error'; text: string };

/** Back to the event list from any step but the scan, which goes back to the event. */
export function useBackToPlayground(inVerify = false, leaveVerify?: () => void) {
  const router = useRouter();
  const back = useCallback(() => {
    if (inVerify && leaveVerify) leaveVerify();
    else router.push('/kiosk/playground');
  }, [router, inVerify, leaveVerify]);
  useKioskBack(back);
}

/** The scan step opens below the event details: bring it into view. */
function scrollIntoView(el: HTMLElement | null) {
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
}

/** Back button only, for event pages without a reminder action (ended, gone). */
export function PlaygroundBack() {
  useBackToPlayground();
  return null;
}

/**
 * "Remind me": saves the event to the verified guest's room page. An
 * unverified guest scans in place, then the reminder saves on its own.
 */
export function ReminderAction({ eventId }: { eventId: string }) {
  const t = useTranslations('kiosk.playground');
  const errorText = useErrorText();
  const { guest, refresh, end } = useKioskGuest();
  const [state, setState] = useState<State>({ step: 'idle' });
  const leaveVerify = useCallback(() => setState({ step: 'idle' }), []);
  useBackToPlayground(state.step === 'verify', leaveVerify);

  const save = useCallback(async () => {
    setState({ step: 'saving' });
    const res = await kioskFetch<{ status: 'saved' | 'already_saved' }>('/api/kiosk/reminders', {
      method: 'POST',
      body: JSON.stringify({ eventId }),
    });
    if (res.ok) return setState({ step: 'saved', already: res.data.status === 'already_saved' });
    if (res.error === 'not_verified' || res.error === 'session_expired') {
      end();
      return setState({ step: 'verify' });
    }
    if (res.error === 'event_ended') return setState({ step: 'ended' });
    if (res.error === 'not_found') return setState({ step: 'gone' });
    setState({ step: 'error', text: errorText(res) });
  }, [eventId, end, errorText]);

  if (state.step === 'gone') {
    return (
      <p role="alert" className="border-s-4 border-status-cancelled ps-4 text-kiosk-body text-status-cancelled">
        {t('gone')}
      </p>
    );
  }
  if (state.step === 'ended') {
    return <p className="text-kiosk-body font-semibold text-ink-muted">{t('ended')}</p>;
  }
  if (state.step === 'verify') {
    return (
      <section ref={scrollIntoView} className="flex scroll-mt-4 flex-col gap-6 border-t border-ink pt-6">
        <h2 className="text-kiosk-title font-semibold [font-stretch:87.5%]">{t('verifyTitle')}</h2>
        <VerifyStep purpose="instay" onVerified={() => void refresh().then(save)} />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Button
        size="kiosk"
        className="w-full"
        disabled={state.step === 'saving'}
        aria-busy={state.step === 'saving'}
        onClick={() => (guest ? void save() : setState({ step: 'verify' }))}
      >
        {state.step === 'saving' ? t('saving') : t('remindMe')}
      </Button>
      <p role="status" aria-live="polite" className={state.step === 'saved' ? 'text-kiosk-body font-semibold' : 'sr-only'}>
        {state.step === 'saved' ? t(state.already ? 'alreadySaved' : 'saved') : null}
      </p>
      {state.step === 'error' ? (
        <p role="alert" className="border-s-4 border-status-cancelled ps-4 text-kiosk-body text-status-cancelled">
          {state.text}
        </p>
      ) : null}
    </div>
  );
}
