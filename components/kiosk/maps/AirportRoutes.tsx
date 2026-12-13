'use client';

import { useTranslations } from 'next-intl';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import { buttonClass } from '@/components/ui/Button';
import { directionsUrl } from '@/lib/maps/directions-url';
import type { Hotel } from '@/lib/maps/hotel';
import type { RouteMode } from '@/lib/maps/route';
import { NavLink } from '../NavLink';
import { useErrorText } from '../useErrorText';
import { useDistance, useDuration } from './format';
import { useRoute } from './useRoute';

function RideCard({ mode, title, place, hotel }: { mode: Extract<RouteMode, 'drive' | 'transit'>; title: string; place: { id: string; name: string }; hotel: Hotel }) {
  const t = useTranslations('kiosk.rides');
  const tr = useTranslations('kiosk.route');
  const errorText = useErrorText();
  const distance = useDistance();
  const duration = useDuration();
  const { state, retry } = useRoute(place.id, mode);
  const r = state.status === 'ok' ? state.route : null;
  return (
    <section data-testid={`ride-${mode}`} className="flex gap-5 rounded-tile border-3 border-ink bg-white p-5">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="text-kiosk-body font-bold">{title}</h2>
        {state.status === 'loading' ? <LoadingState label={tr('loading')} /> : null}
        {state.status === 'error' ? <ErrorState message={errorText(state)} onRetry={retry} /> : null}
        {state.status === 'ok' && !r ? <p className="text-kiosk-small">{tr(`noRoute.${mode}`)}</p> : null}
        {r ? (
          <>
            <p className="text-kiosk-title font-bold tabular-nums">{duration(r.durationS)}</p>
            <p className="text-kiosk-small tabular-nums">
              {distance(r.distanceM)}
              {mode === 'transit' ? (
                <>
                  {` · ${tr('fare')}: `}
                  {r.fare ? <span dir="ltr">{r.fare}</span> : tr('fareUnavailable')}
                </>
              ) : null}
            </p>
            {mode === 'transit' && r.departure ? <p className="text-kiosk-small">{t('nextDeparture', { time: r.departure })}</p> : null}
            <NavLink
              dir="forward"
              href={`/kiosk/discover/${place.id}?mode=${mode}`}
              className={buttonClass('secondary', 'default', 'mt-2 min-h-14 self-start px-5 text-kiosk-small')}
            >
              {t('showRoute')}
            </NavLink>
          </>
        ) : null}
      </div>
      <QrCodeClient value={directionsUrl({ origin: hotel, place, mode })} label={tr('qrLabel')} size={150} />
    </section>
  );
}

/** Live drive and transit routes to the chosen airport; fares and times only as Google gives them. */
export function AirportRoutes({ place, hotel }: { place: { id: string; name: string }; hotel: Hotel }) {
  const t = useTranslations('kiosk.rides');
  return (
    <div className="grid gap-4">
      <RideCard mode="transit" title={t('byTransit')} place={place} hotel={hotel} />
      <RideCard mode="drive" title={t('byCar')} place={place} hotel={hotel} />
    </div>
  );
}
