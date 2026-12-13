'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useKioskBack, useKioskGuest, useReturnToWelcome } from '@/components/kiosk/KioskShell';
import { ItemGrid, NotesStep, QuantityStep } from '@/components/kiosk/services/RequestSteps';
import { useErrorText } from '@/components/kiosk/useErrorText';
import { VerifyStep } from '@/components/kiosk/VerifyStep';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { RequestStatusBadge } from '@/components/ui/RequestStatusBadge';
import type { ServiceRequest } from '@/lib/db/requests';
import { kioskFetch } from '@/lib/kiosk/api';
import { REQUEST_ITEMS, type RequestCategory } from '@/lib/rules/requests';
import { KioskPage } from '@/components/kiosk/KioskPage';
import Image from 'next/image';
import { PHOTOS } from '@/lib/photos';

export type Draft = { category: RequestCategory; quantity: number; notes: string };
type State =
  | { step: 'item' }
  | { step: 'prefill'; draft: Draft }
  | { step: 'quantity'; draft: Draft }
  | { step: 'notes'; draft: Draft; showRequired: boolean }
  | { step: 'verify'; draft: Draft }
  | { step: 'summary'; draft: Draft; key: string; sending: boolean; error: string | null }
  | { step: 'done'; request: ServiceRequest };

const newDraft = (category: RequestCategory): Draft => ({
  category,
  quantity: REQUEST_ITEMS[category].quantity?.default ?? 0,
  notes: '',
});

/**
 * Hotel Services: item → quantity → notes → verified room → summary → sent (M2 spec §6.2).
 * A request prepared by Ask MoMo arrives as `prefill` and opens at verify, or at
 * the summary when the guest is already verified; it is only sent on Send.
 */
export function ServicesScreen({ prefill }: { prefill: Draft | null }) {
  const t = useTranslations('kiosk.services');
  const errorText = useErrorText();
  const { guest, ready, refresh, end } = useKioskGuest();
  const returnToWelcome = useReturnToWelcome();
  const [state, setState] = useState<State>(prefill ? { step: 'prefill', draft: prefill } : { step: 'item' });

  // One idempotency key per summary screen: a double tap or a retry after a lost response is the same request.
  const toSummary = useCallback(
    (draft: Draft) => setState({ step: 'summary', draft, key: crypto.randomUUID(), sending: false, error: null }),
    [],
  );
  const afterNotes = useCallback(
    (draft: Draft) => {
      if (REQUEST_ITEMS[draft.category].notesRequired && !draft.notes.trim()) {
        setState({ step: 'notes', draft, showRequired: true });
      } else if (guest) {
        toSummary(draft);
      } else {
        setState({ step: 'verify', draft });
      }
    },
    [guest, toSummary],
  );

  // Once the session check has answered: verified guests see the summary, others scan first.
  if (state.step === 'prefill' && ready) {
    if (guest) toSummary(state.draft);
    else setState({ step: 'verify', draft: state.draft });
  }

  const back = useCallback(() => {
    setState((s) => {
      if (s.step === 'quantity') return { step: 'item' };
      if (s.step === 'notes') return REQUEST_ITEMS[s.draft.category].quantity ? { step: 'quantity', draft: s.draft } : { step: 'item' };
      if (s.step === 'verify' || (s.step === 'summary' && !s.sending)) return { step: 'notes', draft: s.draft, showRequired: false };
      return s;
    });
  }, []);
  const hasBack =
    state.step === 'quantity' || state.step === 'notes' || state.step === 'verify' || (state.step === 'summary' && !state.sending);
  useKioskBack(hasBack ? back : null);

  const send = useCallback(
    async (draft: Draft, key: string) => {
      setState({ step: 'summary', draft, key, sending: true, error: null });
      const rule = REQUEST_ITEMS[draft.category];
      const res = await kioskFetch<{ request: ServiceRequest }>('/api/kiosk/requests', {
        method: 'POST',
        headers: { 'idempotency-key': key },
        body: JSON.stringify({
          category: draft.category,
          quantity: rule.quantity ? draft.quantity : null,
          notes: draft.notes.trim() || null,
        }),
      });
      if (res.ok) return setState({ step: 'done', request: res.data.request });
      if (res.error === 'not_verified' || res.error === 'session_expired') {
        // The session ended or the stay changed: ask for a fresh scan, keep the draft.
        end();
        return setState({ step: 'verify', draft });
      }
      setState({ step: 'summary', draft, key, sending: false, error: errorText(res) });
    },
    [end, errorText],
  );

  const stepTitle = 'text-kiosk-title font-semibold';

  return (
    <KioskPage>
    <div className="flex flex-col gap-8">
      <div className="relative -mx-[clamp(1.5rem,4vw,3.5rem)] -mt-2 h-[150px] overflow-hidden border-y-3 border-ink">
        <Image src={PHOTOS.towels.src960} alt="" fill sizes="100vw" className="object-cover" preload />
      </div>
      <h1 className="text-sign">{t('title')}</h1>

      {state.step === 'prefill' ? <LoadingState /> : null}

      {state.step === 'item' ? (
        <ItemGrid
          onPick={(c) => {
            const draft = newDraft(c);
            setState(REQUEST_ITEMS[c].quantity ? { step: 'quantity', draft } : { step: 'notes', draft, showRequired: false });
          }}
        />
      ) : null}

      {state.step === 'quantity' ? (
        <QuantityStep
          category={state.draft.category}
          value={state.draft.quantity}
          onChange={(quantity) => setState({ step: 'quantity', draft: { ...state.draft, quantity } })}
          onNext={() => setState({ step: 'notes', draft: state.draft, showRequired: false })}
        />
      ) : null}

      {state.step === 'notes' ? (
        <NotesStep
          category={state.draft.category}
          value={state.draft.notes}
          showRequired={state.showRequired}
          onChange={(notes) => setState({ step: 'notes', draft: { ...state.draft, notes }, showRequired: false })}
          onNext={() => afterNotes(state.draft)}
        />
      ) : null}

      {state.step === 'verify' ? (
        <section className="flex flex-col gap-6">
          <h2 className={stepTitle}>{t('verifyTitle')}</h2>
          <VerifyStep
            purpose="instay"
            onVerified={() => {
              const draft = state.draft;
              void refresh().then(() => toSummary(draft));
            }}
          />
        </section>
      ) : null}

      {state.step === 'summary' ? (
        <section className="flex flex-col gap-8">
          <h2 className={stepTitle}>{t('summaryTitle')}</h2>
          <dl data-testid="request-summary" className="flex flex-col rounded-card border-3 border-ink bg-cream px-6 py-2 shadow-slab">
            <div className="flex flex-col gap-1 border-b border-hairline py-4">
              <dt className="text-kiosk-small text-ink-muted">{t('item')}</dt>
              <dd className="text-kiosk-body font-semibold">
                {t(`items.${state.draft.category}.label`)}
                {REQUEST_ITEMS[state.draft.category].quantity ? (
                  <span className="tabular-nums"> × {state.draft.quantity}</span>
                ) : null}
              </dd>
            </div>
            {state.draft.notes.trim() ? (
              <div className="flex flex-col gap-1 border-b border-hairline py-4">
                <dt className="text-kiosk-small text-ink-muted">{t('notesLabel')}</dt>
                <dd className="whitespace-pre-wrap text-kiosk-body">{state.draft.notes.trim()}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4 border-b border-hairline py-4">
              <div className="flex flex-col gap-1">
                <dt className="text-kiosk-small text-ink-muted">{t('room')}</dt>
                <dd className="text-kiosk-body font-semibold">
                  {guest ? t('verifiedAs', { room: guest.roomNumber, firstName: guest.firstName }) : '…'}
                </dd>
              </div>
              <Button
                variant="ghost"
                size="kiosk"
                disabled={state.sending}
                onClick={() => {
                  end();
                  setState({ step: 'verify', draft: state.draft });
                }}
              >
                {t('notYou')}
              </Button>
            </div>
          </dl>
          {state.error ? (
            <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 text-kiosk-body font-bold">
              {state.error}
            </p>
          ) : null}
          <Button
            size="kiosk"
            className="w-full"
            disabled={state.sending || !guest}
            aria-busy={state.sending}
            onClick={() => void send(state.draft, state.key)}
          >
            {state.sending ? t('sending') : t('send')}
          </Button>
        </section>
      ) : null}

      {state.step === 'done' ? (
        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 className={stepTitle}>{t('doneTitle')}</h2>
            <p className="text-kiosk-body text-ink-muted">{t('doneBody')}</p>
            <p className="flex items-center gap-3 text-kiosk-body">
              {t(`items.${state.request.category}.label`)}
              {state.request.quantity ? <span className="tabular-nums">× {state.request.quantity}</span> : null}
              <RequestStatusBadge status={state.request.status} />
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="kiosk" onClick={() => setState({ step: 'item' })}>
              {t('another')}
            </Button>
            <Button size="kiosk" onClick={returnToWelcome}>
              {t('done')}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
    </KioskPage>
  );
}
