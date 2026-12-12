'use client';

import { useTranslations } from 'next-intl';
import type { RouteStep } from '@/lib/maps/route';
import { useDistance, useDuration } from './format';

const WALK = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 flex-none" fill="none" stroke="#26302a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="13" cy="4" r="2" />
    <path d="M9 21l2-6 3 3v3M7 12l3-4 4 1 2 4M10 8l1 7" />
  </svg>
);
const CAR = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 flex-none" fill="none" stroke="#26302a" strokeWidth="2.4" strokeLinejoin="round">
    <path d="M4 15l1.5-5a2 2 0 0 1 2-1.5h9a2 2 0 0 1 2 1.5L20 15v4H4z" />
    <circle cx="8" cy="16" r="0.8" fill="#26302a" />
    <circle cx="16" cy="16" r="0.8" fill="#26302a" />
  </svg>
);

/** Steps from MoMo's (spec §5.3). Transit rides show line, direction, stops and times; walks between them stay. */
export function RouteSteps({ steps }: { steps: RouteStep[] }) {
  const t = useTranslations('kiosk.route');
  const distance = useDistance();
  const duration = useDuration();
  return (
    <ol data-testid="route-steps" className="flex flex-col rounded-tile border-3 border-ink bg-white px-5">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-4 border-b-2 border-ink/15 py-4 last:border-b-0">
          {s.kind === 'transit' ? (
            <>
              <span className="mt-1 size-7 flex-none rounded-full border-3 border-ink" style={{ background: s.color ?? '#fbce81' }} aria-hidden="true" />
              <div className="flex min-w-0 flex-col gap-1 text-kiosk-small">
                <p className="text-kiosk-body font-bold">
                  {s.line}
                  {s.vehicle ? <span className="font-normal text-ink-muted"> · {s.vehicle}</span> : null}
                </p>
                {s.headsign ? <p>{t('towards', { headsign: s.headsign })}</p> : null}
                <p>
                  {s.from} → {s.to}
                  {s.stops !== null ? <span className="text-ink-muted"> · {t('stops', { count: s.stops })}</span> : null}
                </p>
                <p className="tabular-nums text-ink-muted">
                  {s.departure && s.arrival ? `${s.departure} – ${s.arrival} · ` : null}
                  {duration(s.durationS)}
                </p>
              </div>
            </>
          ) : (
            <>
              {s.kind === 'drive' ? CAR : WALK}
              <div className="flex min-w-0 flex-col gap-1 text-kiosk-small">
                <p className="text-kiosk-body">{s.text || t('walkLeg', { distance: distance(s.distanceM) })}</p>
                <p className="tabular-nums text-ink-muted">
                  {distance(s.distanceM)} · {duration(s.durationS)}
                </p>
              </div>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
