'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { buttonClass } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import type { ApiErrorCode } from '@/lib/api-errors';
import { mapsGet, mapsPeek } from '@/lib/kiosk/maps-client';
import type { StoreDetail } from '@/lib/malls/place';
import { NavLink } from '../NavLink';
import { useErrorText } from '../useErrorText';
import { useDistance } from '../maps/format';
import { NoPhoto, photoSrc } from '../maps/PlaceCard';
import { useDirectoryDate } from './SourceLabels';

type Loaded = { status: 'loading' } | { status: 'ok'; data: StoreDetail } | { status: 'error'; error: ApiErrorCode; retryAfterSec?: number };

/**
 * One store (M6 spec §5.6): where it is (inside the mall only if Google says
 * so), the mall directory's lot when listed there, then Take Me There.
 */
export function StoreScreen({ mallId, storeId, q }: { mallId: string; storeId: string; q: string }) {
  const t = useTranslations('kiosk.malls');
  const d = useTranslations('kiosk.discover');
  const locale = useLocale();
  const errorText = useErrorText();
  const distance = useDistance();
  const date = useDirectoryDate();
  const [attempt, setAttempt] = useState(0);
  const path = `/api/malls/store?${new URLSearchParams({ id: storeId, mall: mallId, ...(q ? { q } : {}), lang: locale })}`;
  const key = `${path}#${attempt}`;
  const [fetched, setFetched] = useState<{ key: string; value: Loaded } | null>(null);
  useEffect(() => {
    let current = true;
    void mapsGet<StoreDetail>(path).then((res) => {
      if (current) setFetched({ key, value: res.ok ? { status: 'ok', data: res.data } : { status: 'error', error: res.error, retryAfterSec: res.retryAfterSec } });
    });
    return () => {
      current = false;
    };
  }, [path, key]);
  const state: Loaded = useMemo(() => {
    if (fetched?.key === key) return fetched.value;
    const cached = mapsPeek<StoreDetail>(path);
    return cached?.ok ? { status: 'ok', data: cached.data } : { status: 'loading' };
  }, [fetched, key, path]);

  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 'error') {
    return (
      <ErrorState
        message={state.error === 'maps_unavailable' || state.error === 'rate_limited' || state.error === 'network' ? errorText(state) : t('storeUnavailable')}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }
  const { store, mall, google, directory } = state.data;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-5">
        <span className="relative size-32 flex-none overflow-hidden rounded-tile border-3 border-ink">
          {store.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoSrc(store.photo.name, 480)} alt="" className="size-full object-cover" />
          ) : (
            <NoPhoto className="size-full" />
          )}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-kiosk-title leading-tight font-bold">{store.name}</h1>
          <p className="text-kiosk-small">{store.address}</p>
          {store.photo?.attribution ? <p className="text-[13px] text-ink-muted">{t('photoBy', { author: store.photo.attribution })}</p> : null}
        </div>
      </header>

      <section className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-white p-5">
        {google === 'inside' ? (
          <p className="flex flex-wrap items-center gap-2 text-kiosk-body font-bold">
            <span className="rounded-full bg-sage px-3 py-0.5">✓ {t('confirmed')}</span>
            {t('inside', { mall: mall.name })}
          </p>
        ) : null}
        {google === 'near' ? <p className="text-kiosk-body font-bold">{t('near', { mall: mall.name })}</p> : null}
        {directory ? (
          <p className="flex flex-col gap-1 text-kiosk-body">
            <span className="self-start rounded-full bg-sage px-3 py-0.5 text-kiosk-small font-bold">✓ {t('listed', { date: date(directory.importedAt) })}</span>
            {directory.lot ? <span className="font-bold">{directory.lot}</span> : null}
          </p>
        ) : null}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-kiosk-small">
          {store.openNow !== null ? (
            <span className={`rounded-full px-2.5 font-bold ${store.openNow ? 'bg-sage' : 'bg-peach'}`}>{store.openNow ? d('open') : d('closed')}</span>
          ) : null}
          <span>{store.todayHours ?? d('hoursUnavailable')}</span>
          {store.rating !== null ? (
            <span aria-label={d('rating', { rating: store.rating, count: store.ratingCount ?? 0 })}>
              <span aria-hidden="true">★ {store.rating.toFixed(1)}</span>
            </span>
          ) : null}
          <span className="text-ink-muted">{t('straight', { distance: distance(store.distanceM) })}</span>
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <NavLink dir="forward" href={`/kiosk/discover/${encodeURIComponent(store.id)}?mode=walk`} className={buttonClass('ink', 'kiosk')}>
          {t('takeMeThere')}
        </NavLink>
        <NavLink dir="back" href={`/kiosk/malls/${encodeURIComponent(mall.id)}${q ? `?${new URLSearchParams({ q })}` : ''}`} className={buttonClass('secondary', 'kiosk')}>
          {t('backToMall')}
        </NavLink>
      </div>
    </div>
  );
}
