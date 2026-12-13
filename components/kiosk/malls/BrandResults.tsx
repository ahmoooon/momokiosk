'use client';

import { useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import type { BrandResult, MallGroup, StoreHit } from '@/lib/malls/brand';
import { NavLink } from '../NavLink';
import { useDistance } from '../maps/format';
import { SourceLabels } from './SourceLabels';

const enc = encodeURIComponent;

function StoreRow({ hit, group, q }: { hit: StoreHit; group: MallGroup | null; q: string }) {
  const t = useTranslations('kiosk.malls');
  const distance = useDistance();
  const body = (
    <>
      <span className="text-kiosk-body leading-tight font-bold">{hit.name}</span>
      {hit.address ? <span className="text-kiosk-small">{hit.address}</span> : null}
      {!group && hit.distanceM !== null ? <span className="text-kiosk-small text-ink-muted">{t('straight', { distance: distance(hit.distanceM) })}</span> : null}
      <SourceLabels hit={hit} mallName={group?.mall.name || null} hasDirectory={group?.mall.hasDirectory ?? true} />
    </>
  );
  const row = 'flex flex-col gap-1.5 rounded-control bg-white p-4';
  if (hit.placeId) {
    const href = group
      ? `/kiosk/malls/${enc(group.mall.id)}/stores/${enc(hit.placeId)}?q=${enc(q)}`
      : `/kiosk/discover/${enc(hit.placeId)}?mode=walk`;
    return (
      <li data-testid="store-row">
        <NavLink dir="forward" href={href} className={`press press-sm ${row} min-h-14 text-start`}>
          {body}
        </NavLink>
      </li>
    );
  }
  // Only in the mall's directory: no Google place to route to, so the route goes to the mall.
  return (
    <li data-testid="store-row" className={`${row} border-2 border-dashed border-ink`}>
      {body}
      {group ? (
        <NavLink dir="forward" href={`/kiosk/discover/${enc(group.mall.id)}?mode=walk`} className={buttonClass('secondary', 'default', 'mt-1 min-h-14 self-start')}>
          {t('takeToMall')}
        </NavLink>
      ) : null}
    </li>
  );
}

/**
 * Brand results (spec §5.3–5.4): one numbered block per mall (numbers match
 * the map pins), stores Google places in no mall apart, and the honest notes.
 * `mall` set = the search inside one mall (no headers, no "outside").
 */
export function BrandResults({
  result,
  q,
  mall,
  onMore,
  loadingMore,
}: {
  result: BrandResult;
  q: string;
  mall?: { id: string; name: string };
  onMore?: () => void;
  loadingMore?: boolean;
}) {
  const t = useTranslations('kiosk.malls');
  const distance = useDistance();
  const empty = result.groups.every((g) => g.stores.length === 0) && result.outside.length === 0;
  return (
    <div className="flex flex-col gap-5" data-testid="brand-results">
      {result.google === 'unavailable' ? (
        <p role="status" className="rounded-tile border-3 border-peach bg-white p-5 text-kiosk-body">
          {t('googleUnavailable')}
        </p>
      ) : null}
      {empty ? (
        <p className="rounded-tile bg-white p-6 text-kiosk-body">{mall ? t('emptyMall', { q, mall: mall.name }) : t('empty', { q })}</p>
      ) : (
        <>
          <ol className="flex flex-col gap-4">
            {result.groups.map((g, i) => (
              <li key={g.mall.id} id={`group-${g.mall.id}`} data-testid={`mall-group-${g.mall.id}`} className="flex flex-col gap-3 rounded-tile border-3 border-ink bg-cream p-4">
                {mall ? null : (
                  <NavLink dir="forward" href={`/kiosk/malls/${enc(g.mall.id)}?q=${enc(q)}`} className="flex min-h-14 items-center gap-3">
                    <span className="grid size-9 flex-none place-items-center rounded-full bg-ink text-[16px] font-extrabold text-cream tabular-nums">{i + 1}</span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-kiosk-body leading-tight font-extrabold underline-offset-4">{g.mall.name || t('unnamedMall')}</span>
                      {g.mall.distanceM !== null ? (
                        <span className="text-kiosk-small text-ink-muted">{t('straight', { distance: distance(g.mall.distanceM) })}</span>
                      ) : null}
                    </span>
                  </NavLink>
                )}
                <ul className="flex flex-col gap-2">
                  {g.stores.map((s) => (
                    <StoreRow key={s.placeId ?? `dir:${s.name}`} hit={s} group={g} q={q} />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          {result.outside.length > 0 ? (
            <section className="flex flex-col gap-3" data-testid="outside">
              <h2 className="text-kiosk-body font-bold">{t('outside')}</h2>
              <ul className="flex flex-col gap-2">
                {result.outside.map((s) => (
                  <StoreRow key={s.placeId ?? s.name} hit={s} group={null} q={q} />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
      {onMore && result.nextPageToken ? (
        <button type="button" onClick={onMore} disabled={loadingMore} className={buttonClass('secondary', 'kiosk', 'self-center')}>
          {t('moreResults')}
        </button>
      ) : null}
      <p className="text-kiosk-small text-ink-muted">{t('storesNotComplete')}</p>
    </div>
  );
}

/** Adds the next Google page to the results: stores deduplicated by place ID, directory rows kept once. */
export function mergeBrand(a: BrandResult, b: BrandResult): BrandResult {
  const key = (s: StoreHit) => s.placeId ?? `dir:${s.name}`;
  const groups = a.groups.map((g) => ({ ...g, stores: [...g.stores] }));
  for (const g of b.groups) {
    const have = groups.find((x) => x.mall.id === g.mall.id);
    if (!have) groups.push(g);
    else for (const s of g.stores) if (!have.stores.some((x) => key(x) === key(s))) have.stores.push(s);
  }
  const outside = [...a.outside, ...b.outside.filter((s) => !a.outside.some((x) => key(x) === key(s)))];
  return { groups, outside, google: b.google === 'unavailable' ? 'unavailable' : a.google, nextPageToken: b.nextPageToken };
}
