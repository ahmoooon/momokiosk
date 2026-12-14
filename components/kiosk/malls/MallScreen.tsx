'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button, buttonClass } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { fieldClass } from '@/components/ui/Field';
import { LoadingState } from '@/components/ui/LoadingState';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import type { ApiErrorCode } from '@/lib/api-errors';
import { mapsGet, mapsPeek } from '@/lib/kiosk/maps-client';
import type { BrandResult } from '@/lib/malls/brand';
import type { MallDetail } from '@/lib/malls/place';
import { KL_TZ } from '@/lib/time';
import { NavLink } from '../NavLink';
import { useErrorText } from '../useErrorText';
import { useDistance, useDuration } from '../maps/format';
import { NoPhoto, photoSrc } from '../maps/PlaceCard';
import { BrandResults } from './BrandResults';
import { useDirectoryDate } from './SourceLabels';

type Loaded<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error'; error: ApiErrorCode; retryAfterSec?: number };

function useLoad<T>(path: string | null, attempt = 0): Loaded<T> {
  const [fetched, setFetched] = useState<{ key: string; value: Loaded<T> } | null>(null);
  const key = `${path}#${attempt}`;
  useEffect(() => {
    if (!path) return;
    let current = true;
    void mapsGet<T>(path).then((res) => {
      if (current) setFetched({ key, value: res.ok ? { status: 'ok', data: res.data } : { status: 'error', error: res.error, retryAfterSec: res.retryAfterSec } });
    });
    return () => {
      current = false;
    };
  }, [path, key]);
  return useMemo(() => {
    if (fetched?.key === key) return fetched.value;
    const cached = path ? mapsPeek<T>(path) : undefined;
    return cached?.ok ? { status: 'ok', data: cached.data } : { status: 'loading' };
  }, [fetched, key, path]);
}

/** Monday = 0 … Sunday = 6 in Kuala Lumpur, matching Google's weekdayDescriptions. */
function klWeekdayIndex(now: Date): number {
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: KL_TZ }).format(now);
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(day);
}

/**
 * The mall page (M6 spec §5.5): photos, this week's hours, straight-line and
 * road distance labelled apart, Take Me There, the official directory and a
 * store search inside this mall.
 */
export function MallScreen({ mallId, initialQ }: { mallId: string; initialQ: string }) {
  const t = useTranslations('kiosk.malls');
  const d = useTranslations('kiosk.discover');
  const locale = useLocale();
  const errorText = useErrorText();
  const distance = useDistance();
  const duration = useDuration();
  const date = useDirectoryDate();
  const [attempt, setAttempt] = useState(0);
  const [q, setQ] = useState(initialQ);
  const [draft, setDraft] = useState(initialQ);
  const detail = useLoad<MallDetail>(`/api/malls/place?${new URLSearchParams({ id: mallId, lang: locale })}`, attempt);
  const [brandAttempt, setBrandAttempt] = useState(0);
  const brand = useLoad<BrandResult>(q ? `/api/malls/brand?${new URLSearchParams({ q, mall: mallId, lang: locale })}` : null, brandAttempt);
  const today = useMemo(() => klWeekdayIndex(new Date()), []);

  useEffect(() => {
    window.history.replaceState(null, '', q ? `?${new URLSearchParams({ q })}` : window.location.pathname);
  }, [q]);

  if (detail.status === 'loading') return <LoadingState />;
  if (detail.status === 'error') {
    return (
      <ErrorState
        message={detail.error === 'maps_unavailable' || detail.error === 'rate_limited' || detail.error === 'network' ? errorText(detail) : t('mallUnavailable')}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }
  const { mall, road, directory } = detail.data;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) setQ(draft.trim());
  };

  return (
    <div className="flex flex-col gap-6">
      {mall.photos.length > 0 ? (
        <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2" aria-label={mall.name}>
          {mall.photos.map((p) => (
            <li key={p.name} data-testid="mall-photo" className="flex w-[clamp(220px,34vw,360px)] flex-none flex-col gap-1">
              <span className="aspect-[4/3] overflow-hidden rounded-tile border-3 border-ink">
                {/* Google photo through our redirect, so the key stays on the server. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoSrc(p.name, 720)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              </span>
              {p.attribution ? <span className="text-[13px] text-ink-muted">{t('photoBy', { author: p.attribution })}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <NoPhoto className="h-40 rounded-tile border-3 border-ink" />
      )}

      <header className="flex flex-col gap-2">
        <h1 className="text-kiosk-title leading-tight font-bold">{mall.name}</h1>
        <p className="text-kiosk-body">{mall.address}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-kiosk-small">
          {mall.openNow !== null ? (
            <span className={`rounded-full px-2.5 font-bold ${mall.openNow ? 'bg-sage' : 'bg-peach'}`}>{mall.openNow ? d('open') : d('closed')}</span>
          ) : null}
          <span>{mall.todayHours ?? d('hoursUnavailable')}</span>
          {mall.rating !== null ? (
            <span aria-label={d('rating', { rating: mall.rating, count: mall.ratingCount ?? 0 })}>
              <span aria-hidden="true">★ {mall.rating.toFixed(1)}</span>
            </span>
          ) : null}
        </p>
      </header>

      <dl data-testid="distances" className="flex flex-col gap-1 rounded-tile border-3 border-ink bg-white px-5 py-4">
        <dt className="text-kiosk-small text-ink-muted">{t('fromHotel')}</dt>
        <dd className="text-kiosk-body font-bold">{t('straight', { distance: distance(mall.distanceM) })}</dd>
        <dd className="text-kiosk-body font-bold">
          {road ? t('road', { distance: distance(road.distanceM), duration: duration(road.durationS) }) : t('roadUnavailable')}
        </dd>
      </dl>

      <NavLink dir="forward" href={`/kiosk/discover/${encodeURIComponent(mall.id)}?mode=walk`} className={buttonClass('ink', 'kiosk', 'self-start')}>
        {t('takeMeThere')}
      </NavLink>

      <section className="flex flex-col gap-4 rounded-tile border-3 border-ink bg-butter p-5">
        <form role="search" onSubmit={submit} className="flex flex-col gap-3">
          <label htmlFor="mall-store-search" className="text-kiosk-body font-bold">
            {t('findInMall', { mall: mall.name })}
          </label>
          <div className="flex gap-3">
            <input
              id="mall-store-search"
              type="search"
              placeholder={t('findInMallPlaceholder')}
              value={draft}
              maxLength={60}
              enterKeyHint="search"
              onChange={(e) => setDraft(e.target.value)}
              className={fieldClass('kiosk')}
            />
            <Button type="submit" variant="ink" className="min-h-14 rounded-input px-6 text-kiosk-body">
              {d('search')}
            </Button>
          </div>
        </form>
        {q && brand.status === 'loading' ? <LoadingState label={t('searching')} /> : null}
        {q && brand.status === 'error' ? <ErrorState message={errorText(brand)} onRetry={() => setBrandAttempt((n) => n + 1)} /> : null}
        {q && brand.status === 'ok' ? <BrandResults result={brand.data} q={q} mall={{ id: mall.id, name: mall.name }} /> : null}
      </section>

      <div className="grid gap-5 min-[1000px]:grid-cols-2 min-[1000px]:items-start">
        <section className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-white p-5">
          <h2 className="text-kiosk-body font-bold">{t('hours')}</h2>
          {mall.weekHours ? (
            <ul data-testid="week-hours" className="flex flex-col gap-1 text-kiosk-small">
              {mall.weekHours.map((line, i) => (
                <li key={line} aria-current={i === today ? 'date' : undefined} className={i === today ? 'rounded-control bg-butter px-2 font-bold' : 'px-2'}>
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-kiosk-small">{d('hoursUnavailable')}</p>
          )}
        </section>

        <section data-testid="directory" className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-white p-5">
          <h2 className="text-kiosk-body font-bold">{directory ? t('directoryTitle') : t('noDirectory')}</h2>
          {directory?.importedAt ? (
            <>
              <p className="text-kiosk-small">{t('directoryAsOf', { date: date(directory.importedAt), count: directory.storeCount })}</p>
              <div className="flex items-center gap-4">
                <QrCodeClient value={directory.sourceUrl} label={t('directoryQr')} size={150} />
                <p className="min-w-0 text-kiosk-small break-all">
                  {directory.sourceUrl}
                  <span className="mt-1 block text-ink-muted">{t('scanHint')}</span>
                </p>
              </div>
            </>
          ) : mall.website ? (
            <>
              <p className="text-kiosk-small font-bold">{t('website')}</p>
              <div className="flex items-center gap-4">
                <QrCodeClient value={mall.website} label={t('websiteQr')} size={150} />
                <p className="min-w-0 text-kiosk-small break-all">
                  {mall.website}
                  <span className="mt-1 block text-ink-muted">{t('scanHint')}</span>
                </p>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
