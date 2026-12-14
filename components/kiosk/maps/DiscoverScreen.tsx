'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { fieldClass } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import type { ApiErrorCode } from '@/lib/api-errors';
import type { Category } from '@/lib/maps/categories';
import { mapsSearchUrl } from '@/lib/maps/directions-url';
import type { LatLng, PlaceCard } from '@/lib/maps/place-card';
import type { KioskResult } from '@/lib/kiosk/api';
import { mapsGet, mapsPeek } from '@/lib/kiosk/maps-client';
import { useErrorText } from '../useErrorText';
import { CategoryChips } from './CategoryChips';
import { LazyMapView as MapView } from './LazyMapView';
import { PlaceCardItem } from './PlaceCard';

export type DiscoverQuery = { cat: Category; q: string; openNow: boolean };
type Results =
  | { status: 'loading' }
  | { status: 'ok'; places: PlaceCard[] }
  | { status: 'error'; error: ApiErrorCode; retryAfterSec?: number };

const toResults = (res: KioskResult<{ places: PlaceCard[] }>): Results =>
  res.ok ? { status: 'ok', places: res.data.places } : { status: 'error', error: res.error, retryAfterSec: res.retryAfterSec };

function queryString({ cat, q, openNow }: DiscoverQuery): string {
  const p = new URLSearchParams({ mode: 'discover' });
  if (q) p.set('q', q);
  else p.set('cat', cat);
  if (openNow) p.set('openNow', '1');
  return p.toString();
}

/**
 * Discover KL (spec §5.2): search, chips, open now, the map and numbered
 * cards. Google is asked only when the guest opens the screen, taps a chip,
 * toggles open now or submits a search, never while typing.
 */
export function DiscoverScreen({ initial, fake, hotel }: { initial: DiscoverQuery; fake: boolean; hotel: LatLng }) {
  const t = useTranslations('kiosk.discover');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const errorText = useErrorText();
  const router = useRouter();
  const [query, setQuery] = useState(initial);
  const [draft, setDraft] = useState(initial.q);
  const [fetched, setFetched] = useState<{ key: string; results: Results } | null>(null);
  const [active, setActive] = useState<{ key: string; id: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const qs = queryString(query);
  const path = `/api/maps/search?${qs}&lang=${encodeURIComponent(locale)}`;
  const fetchKey = `${path}#${attempt}`;
  // A query asked before in this session shows at once from memory; a new one shows loading until it lands.
  const results: Results = useMemo(() => {
    if (fetched?.key === fetchKey) return fetched.results;
    const cached = mapsPeek<{ places: PlaceCard[] }>(path);
    return cached ? toResults(cached) : { status: 'loading' };
  }, [fetched, fetchKey, path]);
  const activeId = active?.key === path ? active.id : null;

  useEffect(() => {
    window.history.replaceState(null, '', `?${qs}`);
    let current = true;
    void mapsGet<{ places: PlaceCard[] }>(path).then((res) => {
      if (current) setFetched({ key: fetchKey, results: toResults(res) });
    });
    return () => {
      current = false;
    };
  }, [qs, path, fetchKey]);

  const places = useMemo(() => (results.status === 'ok' ? results.places : []), [results]);
  const pins = useMemo(() => places.map((p, i) => ({ n: i + 1, id: p.id, name: p.name, location: p.location })), [places]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (q) setQuery((s) => ({ ...s, q }));
  };
  const onPin = (id: string) => {
    setActive({ key: path, id });
    document.getElementById(`place-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-kiosk-title font-bold">{t('title')}</h1>
      <form role="search" onSubmit={submit} className="flex gap-3">
        <input
          type="search"
          aria-label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          value={draft}
          maxLength={100}
          enterKeyHint="search"
          onChange={(e) => setDraft(e.target.value)}
          className={fieldClass('kiosk')}
        />
        <Button type="submit" variant="ink" className="min-h-14 rounded-input px-6 text-kiosk-body">
          {t('search')}
        </Button>
      </form>
      <CategoryChips
        value={query.q ? null : query.cat}
        onChange={(cat) => {
          // Malls has its own mode (M6): malls within 20 km and brand search.
          if (cat === 'malls') return router.push('/kiosk/discover?mode=malls');
          setDraft('');
          setQuery((s) => ({ ...s, cat, q: '' }));
        }}
      />
      <div className="flex items-center justify-between gap-4">
        <label className="inline-flex min-h-14 items-center gap-3 text-kiosk-small font-bold">
          <input
            type="checkbox"
            checked={query.openNow}
            onChange={(e) => setQuery((s) => ({ ...s, openNow: e.target.checked }))}
            className="size-7 accent-ink"
          />
          {t('openNow')}
        </label>
        <span className="text-kiosk-small text-ink-muted">
          {results.status === 'ok' ? `${t('results', { count: places.length })} · ${t('sorted')}` : null}
        </span>
      </div>

      <MapView fake={fake} hotel={hotel} pins={pins} activeId={activeId} onPin={onPin} className="h-[clamp(260px,32vh,600px)]" />

      {results.status === 'loading' ? <LoadingState label={t('loading')} /> : null}
      {results.status === 'error' ? (
        <div role="alert" className="flex items-center gap-6 rounded-tile border-3 border-peach bg-white p-6">
          <p className="flex-1 text-kiosk-body">{errorText({ error: results.error, retryAfterSec: results.retryAfterSec })}</p>
          {results.error === 'maps_unavailable' ? (
            <div className="flex flex-col items-center gap-2 text-center text-kiosk-small">
              <QrCodeClient value={mapsSearchUrl(query.q || `${t(`chips.${query.cat}`)} near MoMo's Kuala Lumpur`)} label={t('mapsQr')} size={170} />
              {t('mapsQrHint')}
            </div>
          ) : (
            <Button onClick={() => setAttempt((n) => n + 1)} className="min-h-14 px-5 text-kiosk-small">
              {tCommon('retry')}
            </Button>
          )}
        </div>
      ) : null}
      {results.status === 'ok' && places.length === 0 ? <p className="rounded-tile bg-white p-6 text-kiosk-body">{t('empty')}</p> : null}
      {places.length > 0 ? (
        <ol className="flex flex-col gap-4 pb-4">
          {places.map((p, i) => (
            <PlaceCardItem key={p.id} n={i + 1} place={p} active={p.id === activeId} />
          ))}
        </ol>
      ) : null}
    </div>
  );
}
