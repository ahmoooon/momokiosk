'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import type { ApiErrorCode } from '@/lib/api-errors';
import { mapsGet, mapsPeek } from '@/lib/kiosk/maps-client';
import { directionsUrl } from '@/lib/maps/directions-url';
import type { Hotel } from '@/lib/maps/hotel';
import type { PlaceCard } from '@/lib/maps/place-card';
import { ROUTE_MODES, type RouteMode, type RouteView } from '@/lib/maps/route';
import { useErrorText } from '../useErrorText';
import { DirectionsQr } from './DirectionsQr';
import { useDistance, useDuration } from './format';
import { LazyMapView as MapView } from './LazyMapView';
import { NoPhoto, photoSrc } from './PlaceCard';
import { RouteSteps } from './RouteSteps';
import { useRoute } from './useRoute';

type PlaceState = { status: 'loading' } | { status: 'ok'; place: PlaceCard } | { status: 'error'; error: ApiErrorCode };

export function RouteSummary({ route }: { route: RouteView }) {
  const t = useTranslations('kiosk.route');
  const distance = useDistance();
  const duration = useDuration();
  const item = (label: string, value: ReactNode) => (
    <div className="flex flex-col">
      <dt className="text-kiosk-small text-ink-muted">{label}</dt>
      <dd className="text-kiosk-body font-bold tabular-nums">{value}</dd>
    </div>
  );
  return (
    <dl data-testid="route-summary" className="flex flex-wrap gap-x-8 gap-y-3 rounded-tile border-3 border-ink bg-white px-5 py-4">
      {item(t('duration'), duration(route.durationS))}
      {item(t('distance'), distance(route.distanceM))}
      {route.mode === 'transit' ? (
        <>
          {route.departure ? item(t('leave'), route.departure) : null}
          {route.arrival ? item(t('arrive'), route.arrival) : null}
          {item(t('fare'), route.fare ? <span dir="ltr">{route.fare}</span> : t('fareUnavailable'))}
        </>
      ) : null}
    </dl>
  );
}

/**
 * Take Me There (spec §5.3): the route from MoMo's by walk, drive or public
 * transport, the steps, and the directions QR for the guest's phone.
 */
export function RouteScreen({ placeId, initialMode, fake, hotel }: { placeId: string; initialMode: RouteMode; fake: boolean; hotel: Hotel }) {
  const t = useTranslations('kiosk.route');
  const locale = useLocale();
  const errorText = useErrorText();
  const [mode, setMode] = useState(initialMode);
  const [fetched, setFetched] = useState<{ path: string; attempt: number; place: PlaceState } | null>(null);
  const [placeTry, setPlaceTry] = useState(0);
  const { state: route, retry } = useRoute(placeId, mode);
  const placePath = `/api/maps/place?${new URLSearchParams({ id: placeId, lang: locale })}`;
  const place: PlaceState = useMemo(() => {
    if (fetched?.path === placePath && fetched.attempt === placeTry) return fetched.place;
    const cached = mapsPeek<{ place: PlaceCard }>(placePath);
    return cached?.ok ? { status: 'ok', place: cached.data.place } : { status: 'loading' };
  }, [fetched, placePath, placeTry]);

  useEffect(() => {
    let current = true;
    void mapsGet<{ place: PlaceCard }>(placePath).then((res) => {
      if (current) {
        setFetched({ path: placePath, attempt: placeTry, place: res.ok ? { status: 'ok', place: res.data.place } : { status: 'error', error: res.error } });
      }
    });
    return () => {
      current = false;
    };
  }, [placePath, placeTry]);

  const choose = (m: RouteMode) => {
    setMode(m);
    window.history.replaceState(null, '', `?mode=${m}`);
  };

  const p = place.status === 'ok' ? place.place : null;
  const pins = useMemo(() => (p ? [{ n: 1, id: p.id, name: p.name, location: p.location, label: '⚑' }] : []), [p]);

  if (place.status === 'loading') return <LoadingState />;
  if (place.status === 'error') {
    return (
      <ErrorState
        message={place.error === 'maps_unavailable' ? errorText(place) : t('placeUnavailable')}
        onRetry={() => setPlaceTry((n) => n + 1)}
      />
    );
  }

  const url = directionsUrl({ origin: hotel, place: { id: place.place.id, name: place.place.name }, mode });
  const r = route.status === 'ok' ? route.route : null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-5">
        <span className="relative size-28 flex-none overflow-hidden rounded-tile border-3 border-ink">
          {place.place.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoSrc(place.place.photo.name, 480)} alt="" className="size-full object-cover" />
          ) : (
            <NoPhoto className="size-full" />
          )}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-kiosk-small font-bold text-ink-muted">{t('fromHotel')}</p>
          <h1 className="text-kiosk-title leading-tight font-bold">{place.place.name}</h1>
          <p className="text-kiosk-small">{place.place.address}</p>
        </div>
      </header>

      <div role="tablist" aria-label={t('modesLabel')} className="grid grid-cols-3 gap-2">
        {ROUTE_MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={m === mode}
            onClick={() => choose(m)}
            className={`press press-sm min-h-14 rounded-control px-3 text-kiosk-small font-bold ${m === mode ? 'bg-ink text-cream' : 'bg-cream'}`}
          >
            {t(`modes.${m}`)}
          </button>
        ))}
      </div>

      <div className="grid gap-5 min-[1000px]:grid-cols-[minmax(0,1fr)_300px] min-[1000px]:items-start">
        <div role="tabpanel" className="flex min-w-0 flex-col gap-5">
          <MapView fake={fake} hotel={hotel} pins={pins} activeId={null} polyline={r?.polyline || null} className="h-[clamp(260px,32vh,600px)]" />
          {route.status === 'loading' ? <LoadingState label={t('loading')} /> : null}
          {route.status === 'error' ? <ErrorState message={errorText(route)} onRetry={retry} /> : null}
          {route.status === 'ok' && !r ? (
            <div role="status" className="flex flex-col gap-2 rounded-tile border-3 border-ink bg-white p-5">
              <p className="text-kiosk-body font-bold">{t(`noRoute.${mode}`)}</p>
              <p className="text-kiosk-small">{t('noRouteHint')}</p>
            </div>
          ) : null}
          {r ? (
            <>
              <RouteSummary route={r} />
              <h2 className="text-kiosk-body font-bold">{t('steps')}</h2>
              <RouteSteps steps={r.steps} />
            </>
          ) : null}
        </div>
        <DirectionsQr url={url} address={place.place.address} />
      </div>
    </div>
  );
}
