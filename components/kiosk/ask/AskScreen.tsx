'use client';

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { Button, buttonClass } from '@/components/ui/Button';
import { fieldClass } from '@/components/ui/Field';
import { LoadingState } from '@/components/ui/LoadingState';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import type { AskAnswer } from '@/lib/ai/agent';
import type { ChatTurn } from '@/lib/ai/history';
import type { ApiErrorCode } from '@/lib/api-errors';
import { kioskFetch } from '@/lib/kiosk/api';
import { directionsUrl } from '@/lib/maps/directions-url';
import { decodePolyline } from '@/lib/maps/polyline';
import type { Hotel } from '@/lib/maps/hotel';
import { NavLink } from '../NavLink';
import { useErrorText } from '../useErrorText';
import { LazyMapView as MapView } from '../maps/LazyMapView';
import { PlaceCardItem } from '../maps/PlaceCard';
import { RouteSummary } from '../maps/RouteScreen';

type Status =
  | { kind: 'idle' }
  | { kind: 'asking'; question: string }
  | { kind: 'answer'; question: string; answer: AskAnswer }
  | { kind: 'error'; question: string; error: ApiErrorCode; retryAfterSec?: number };

const MAX_TURNS = 6;

/**
 * Ask MoMo (M4 spec §5.1). Only the Ask button calls Gemini; sample questions
 * only fill the box. The last 6 turns live here and go with each question;
 * leaving the screen forgets them.
 */
export function AskScreen({ fake, hotel, popular = [] }: { fake: boolean; hotel: Hotel; popular?: string[] }) {
  const t = useTranslations('kiosk.ask');
  const tCommon = useTranslations('common');
  const tServices = useTranslations('kiosk.services');
  const tRoute = useTranslations('kiosk.route');
  const locale = useLocale();
  const format = useFormatter();
  const errorText = useErrorText();
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const answer = status.kind === 'answer' ? status.answer : null;
  const pins = useMemo(() => {
    if (!answer) return [];
    if (answer.route) {
      // The destination is where the route line ends.
      const end = decodePolyline(answer.route.view.polyline).at(-1);
      return end ? [{ n: 1, id: answer.route.placeId, name: answer.route.placeName, location: end, label: '⚑' }] : [];
    }
    return answer.places.map((p, i) => ({ n: i + 1, id: p.id, name: p.name, location: p.location }));
  }, [answer]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(draft.trim());
  };

  const ask = async (question: string) => {
    if (!question || status.kind === 'asking') return;
    setStatus({ kind: 'asking', question });
    const res = await kioskFetch<AskAnswer>('/api/ai/ask', {
      method: 'POST',
      body: JSON.stringify({ question, history: turns, lang: locale }),
    });
    if (!res.ok) return setStatus({ kind: 'error', question, error: res.error, retryAfterSec: res.retryAfterSec });
    setDraft('');
    setStatus({ kind: 'answer', question, answer: res.data });
    setTurns((prev) =>
      [
        ...prev,
        { role: 'user' as const, text: question },
        { role: 'model' as const, text: res.data.reply, places: res.data.places.map((p) => ({ id: p.id, name: p.name })) },
      ].slice(-MAX_TURNS),
    );
  };

  const checked = answer ? t('source', { time: format.dateTime(new Date(answer.checkedAt), { hour: 'numeric', minute: '2-digit' }) }) : '';
  const asking = status.kind === 'asking';

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-kiosk-title font-bold">{t('title')}</h1>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div className="flex gap-3">
          <input
            type="text"
            aria-label={t('label')}
            placeholder={turns.length ? t('followUp') : t('placeholder')}
            value={draft}
            maxLength={300}
            enterKeyHint="send"
            disabled={asking}
            onChange={(e) => setDraft(e.target.value)}
            className={fieldClass('kiosk')}
          />
          <Button type="submit" variant="ink" disabled={asking || !draft.trim()} className="min-h-14 rounded-input px-7 text-kiosk-body">
            {t('ask')}
          </Button>
        </div>
        <p className="text-kiosk-small text-ink-muted">{t('notice')}</p>
      </form>

      {status.kind === 'idle' ? (
        <section aria-label={t('samplesLabel')} className="flex flex-col gap-3">
          <h2 className="text-kiosk-small font-bold">{t('samplesLabel')}</h2>
          <div className="flex flex-wrap gap-2">
            {[...(t.raw('samples') as string[]), ...popular].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setDraft(q)}
                className="press press-sm min-h-14 rounded-full bg-cream px-5 text-start text-kiosk-small font-bold"
              >
                {q}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {status.kind !== 'idle' ? (
        <p className="text-kiosk-small text-ink-muted">
          {t('youAsked')}: <span className="font-bold text-ink">{status.question}</span>
        </p>
      ) : null}

      {asking ? <LoadingState label={t('thinking')} /> : null}

      {status.kind === 'error' ? (
        <div role="alert" className="flex flex-col gap-4 rounded-tile border-3 border-peach bg-white p-6">
          <p className="text-kiosk-body">{errorText({ error: status.error, retryAfterSec: status.retryAfterSec })}</p>
          {status.error === 'network' || status.error === 'server_error' ? (
            <Button onClick={() => void ask(status.question)} className="min-h-14 self-start px-5 text-kiosk-small">
              {tCommon('retry')}
            </Button>
          ) : null}
          <Link href="/kiosk/discover?mode=discover" replace className={buttonClass('secondary', 'default', 'min-h-14 self-start px-5 text-kiosk-small')}>
            {t('searchMap')}
          </Link>
        </div>
      ) : null}

      {answer ? (
        <>
          <section className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-butter p-5">
            <p data-testid="ask-reply" className="text-kiosk-body whitespace-pre-wrap">
              {answer.reply}
            </p>
            {answer.places.length === 0 && !answer.route && !answer.request ? (
              <p className="text-kiosk-small">{t('askReception')}</p>
            ) : null}
          </section>

          {answer.request ? (
            <section data-testid="ask-request" className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-white p-5">
              <h2 className="text-kiosk-body font-bold">{t('requestTitle')}</h2>
              <p className="text-kiosk-body">
                {tServices(`items.${answer.request.category}.label`)}
                {answer.request.quantity ? <span className="tabular-nums"> × {answer.request.quantity}</span> : null}
                {answer.request.notes ? <span className="block text-kiosk-small text-ink-muted">{answer.request.notes}</span> : null}
              </p>
              <p className="text-kiosk-small text-ink-muted">{t('requestHint')}</p>
              <NavLink
                dir="forward"
                href={`/kiosk/services/confirm?${new URLSearchParams({
                  item: answer.request.category,
                  ...(answer.request.quantity ? { qty: String(answer.request.quantity) } : {}),
                  ...(answer.request.notes ? { notes: answer.request.notes } : {}),
                })}`}
                className={buttonClass('primary', 'kiosk', 'self-start')}
              >
                {t('review')}
              </NavLink>
            </section>
          ) : null}

          {answer.route || answer.places.length > 0 ? (
            <MapView
              fake={fake}
              hotel={hotel}
              pins={pins}
              polyline={answer.route?.view.polyline || null}
              className="h-[clamp(260px,32vh,600px)]"
            />
          ) : null}

          {answer.route ? (
            <section className="grid gap-5 min-[1000px]:grid-cols-[minmax(0,1fr)_260px] min-[1000px]:items-start">
              <div className="flex flex-col gap-3">
                <RouteSummary route={answer.route.view} />
                <p className="text-kiosk-small text-ink-muted">{checked}</p>
                <NavLink
                  dir="forward"
                  href={`/kiosk/discover/${encodeURIComponent(answer.route.placeId)}?mode=${answer.route.mode}`}
                  className={buttonClass('secondary', 'default', 'min-h-14 self-start px-5 text-kiosk-small')}
                >
                  {t('showRoute')}
                </NavLink>
              </div>
              <div className="flex justify-center">
                <QrCodeClient
                  value={directionsUrl({ origin: hotel, place: { id: answer.route.placeId, name: answer.route.placeName }, mode: answer.route.mode })}
                  label={tRoute('qrLabel')}
                  size={200}
                />
              </div>
            </section>
          ) : null}

          {answer.places.length > 0 ? (
            <ol className="flex flex-col gap-4 pb-4">
              {answer.places.map((p, i) => (
                <PlaceCardItem key={p.id} n={i + 1} place={p} active={false} source={checked} />
              ))}
            </ol>
          ) : null}

          <Button
            variant="secondary"
            size="kiosk"
            className="self-start"
            onClick={() => {
              setTurns([]);
              setDraft('');
              setStatus({ kind: 'idle' });
            }}
          >
            {t('newQuestion')}
          </Button>
        </>
      ) : null}
    </div>
  );
}
