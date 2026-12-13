'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { PlaceCard } from '@/lib/maps/place-card';
import { NavLink } from '../NavLink';
import { useDistance } from './format';

export function photoSrc(name: string, w = 320): string {
  return `/api/maps/photo?${new URLSearchParams({ name, w: String(w) })}`;
}

/** Stand-in for a place without a photo: a colour tile with a map-pin drawing. */
export function NoPhoto({ className = '' }: { className?: string }) {
  return (
    <span data-testid="no-photo" className={`grid place-items-center bg-sage ${className}`} aria-hidden="true">
      <svg viewBox="0 0 48 48" className="size-1/2" fill="none" stroke="#26302a" strokeWidth="3.2" strokeLinejoin="round">
        <path d="M24 43s13-13 13-23a13 13 0 0 0-26 0c0 10 13 23 13 23z" />
        <circle cx="24" cy="20" r="5" />
      </svg>
    </span>
  );
}

/**
 * One numbered result (spec §5.2). Tapping opens Take Me There, or `href`
 * (malls open their mall page). `distanceText` replaces "{distance} from
 * MoMo's" and `extra` adds a line (malls: the directory badge).
 */
export function PlaceCardItem({
  n,
  place,
  active,
  source,
  href,
  distanceText,
  extra,
}: {
  n: number;
  place: PlaceCard;
  active: boolean;
  source?: string;
  href?: string;
  distanceText?: string;
  extra?: ReactNode;
}) {
  const t = useTranslations('kiosk.discover');
  const distance = useDistance();
  return (
    <li id={`place-${place.id}`} data-testid="place-card" data-active={active} className="scroll-mt-4">
      <NavLink
        dir="forward"
        href={href ?? `/kiosk/discover/${encodeURIComponent(place.id)}?mode=walk`}
        className={`press press-tile flex min-h-28 gap-4 rounded-tile p-3 pe-5 text-start ${active ? 'bg-butter' : 'bg-white'}`}
      >
        <span className="relative size-24 flex-none overflow-hidden rounded-control border-3 border-ink">
          {place.photo ? (
            // Google photo through our redirect, so the key stays on the server.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoSrc(place.photo.name)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          ) : (
            <NoPhoto className="size-full" />
          )}
          <span className="absolute start-1 top-1 grid size-8 place-items-center rounded-full bg-ink text-[15px] font-extrabold text-cream tabular-nums">
            {n}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-kiosk-body leading-tight font-bold">{place.name}</span>
          <span className="text-kiosk-small text-ink-muted">
            {[place.category, distanceText ?? t('away', { distance: distance(place.distanceM) })].filter(Boolean).join(' · ')}
          </span>
          <span className="truncate text-kiosk-small">{place.address}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-kiosk-small">
            {place.openNow !== null ? (
              <span className={`rounded-full px-2.5 font-bold ${place.openNow ? 'bg-sage' : 'bg-peach'}`}>
                {place.openNow ? t('open') : t('closed')}
              </span>
            ) : null}
            <span>{place.todayHours ?? t('hoursUnavailable')}</span>
            {place.rating !== null ? (
              <span aria-label={t('rating', { rating: place.rating, count: place.ratingCount ?? 0 })}>
                <span aria-hidden="true">
                  ★ {place.rating.toFixed(1)}
                  {place.ratingCount ? <span className="text-ink-muted"> ({place.ratingCount})</span> : null}
                </span>
              </span>
            ) : null}
          </span>
          {extra}
          {source ? (
            <span data-testid="place-source" className="text-[13px] text-ink-muted">
              {source}
              {place.mapsUrl ? <span className="block break-all">{place.mapsUrl.replace(/^https:\/\//, '')}</span> : null}
            </span>
          ) : null}
          {place.photo?.attribution ? (
            <span className="text-[13px] text-ink-muted">{t('photoBy', { author: place.photo.attribution })}</span>
          ) : null}
        </span>
      </NavLink>
    </li>
  );
}
