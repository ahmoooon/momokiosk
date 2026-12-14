'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button, buttonClass } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { fieldClass } from '@/components/ui/Field';
import { LoadingState } from '@/components/ui/LoadingState';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import type { ApiErrorCode } from '@/lib/api-errors';
import type { KioskResult } from '@/lib/kiosk/api';
import { mapsGet, mapsPeek } from '@/lib/kiosk/maps-client';
import type { BrandResult } from '@/lib/malls/brand';
import type { MallCard } from '@/lib/malls/list';
import { mapsSearchUrl } from '@/lib/maps/directions-url';
import type { LatLng } from '@/lib/maps/place-card';
import { useErrorText } from '../useErrorText';
import { CategoryChips } from '../maps/CategoryChips';
import { useDistance } from '../maps/format';
import { LazyMapView as MapView } from '../maps/LazyMapView';
import { PlaceCardItem } from '../maps/PlaceCard';
import { BrandResults, mergeBrand } from './BrandResults';

type Failure = { status: 'error'; error: ApiErrorCode; retryAfterSec?: number };
type Page = { malls: MallCard[]; nextPageToken: string | null };
type Loaded<T> = { status: 'loading' } | { status: 'ok'; data: T } | Failure;

const toLoaded = <T,>(res: KioskResult<T>): Loaded<T> =>
  res.ok ? { status: 'ok', data: res.data } : { status: 'error', error: res.error, retryAfterSec: res.retryAfterSec };

/** Fetches `path` (once per path and attempt; answers asked before show at once from the kiosk's memory). */
function useMapsData<T>(path: string | null, attempt: number): Loaded<T> {
  const [fetched, setFetched] = useState<{ key: string; value: Loaded<T> } | null>(null);
  const key = `${path}#${attempt}`;
  useEffect(() => {
    if (!path) return;
    let current = true;
    void mapsGet<T>(path).then((res) => {
      if (current) setFetched({ key, value: toLoaded(res) });
    });
    return () => {
      current = false;
    };
  }, [path, key]);
  return useMemo(() => {
    if (!path) return { status: 'loading' };
    if (fetched?.key === key) return fetched.value;
    const cached = mapsPeek<T>(path);
    return cached ? toLoaded(cached) : { status: 'loading' };
  }, [fetched, key, path]);
}

/**
 * Malls mode of Discover (M6 spec §5.3): malls within 20 km, nearest first,
 * a page at a time, and brand search across them. Google is asked only on
 * opening, Show more, open now or a submitted search.
 */
export function MallsScreen({ initial, fake, hotel }: { initial: { q: string; openNow: boolean }; fake: boolean; hotel: LatLng }) {
  const t = useTranslations('kiosk.malls');
  const d = useTranslations('kiosk.discover');
  const locale = useLocale();
  const router = useRouter();
  const errorText = useErrorText();
  const distance = useDistance();
  const [q, setQ] = useState(initial.q);
  const [draft, setDraft] = useState(initial.q);
  const [openNow, setOpenNow] = useState(initial.openNow);
  const [active, setActive] = useState<string | null>(null);

  const listPath = q ? null : `/api/malls/list?${new URLSearchParams({ ...(openNow ? { openNow: '1' } : {}), lang: locale })}`;
  const brandPath = q ? `/api/malls/brand?${new URLSearchParams({ q, lang: locale })}` : null;
  const [attempt, setAttempt] = useState(0);
  const list = useMapsData<Page>(listPath, attempt);
  const brand = useMapsData<BrandResult>(brandPath, attempt);
  // Later pages, kept per first-page path so a new search starts clean.
  const [more, setMore] = useState<{ path: string; pages: Page[]; brand: BrandResult | null; loading: boolean } | null>(null);
  const extra = more && more.path === (listPath ?? brandPath) ? more : null;

  useEffect(() => {
    const p = new URLSearchParams({ mode: 'malls' });
    if (q) p.set('q', q);
    if (openNow) p.set('openNow', '1');
    window.history.replaceState(null, '', `?${p}`);
  }, [q, openNow]);

  const malls = useMemo(() => {
    if (list.status !== 'ok') return [];
    const seen = new Set<string>();
    return [list.data, ...(extra?.pages ?? [])].flatMap((p) => p.malls).filter((m) => !seen.has(m.id) && seen.add(m.id));
  }, [list, extra]);
  const lastPage = extra?.pages.at(-1) ?? (list.status === 'ok' ? list.data : null);
  const brandResult = useMemo(() => {
    if (brand.status !== 'ok') return null;
    return extra?.brand ? mergeBrand(brand.data, extra.brand) : brand.data;
  }, [brand, extra]);

  const loadMore = async () => {
    const base = listPath ?? brandPath;
    const token = q ? brandResult?.nextPageToken : lastPage?.nextPageToken;
    if (!base || !token) return;
    setMore((m) => ({ path: base, pages: m?.path === base ? m.pages : [], brand: m?.path === base ? m.brand : null, loading: true }));
    const res = await mapsGet<Page | BrandResult>(`${base}&pageToken=${encodeURIComponent(token)}`);
    setMore((m) => {
      const prev = m?.path === base ? m : { path: base, pages: [], brand: null, loading: false };
      if (!res.ok) return { ...prev, loading: false };
      if (q) {
        const b = res.data as BrandResult;
        return { ...prev, brand: prev.brand ? mergeBrand(prev.brand, b) : b, loading: false };
      }
      return { ...prev, pages: [...prev.pages, res.data as Page], loading: false };
    });
  };

  const pins = useMemo(() => {
    if (q) {
      return (brandResult?.groups ?? [])
        .map((g, i) => ({ n: i + 1, id: g.mall.id, name: g.mall.name, location: g.mall.location }))
        .filter((p): p is { n: number; id: string; name: string; location: LatLng } => p.location !== null);
    }
    return malls.map((m, i) => ({ n: i + 1, id: m.id, name: m.name, location: m.location }));
  }, [q, brandResult, malls]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (text) setQ(text);
  };
  const onPin = (id: string) => {
    setActive(id);
    document.getElementById(q ? `group-${id}` : `place-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const failure = (q ? brand : list) as Loaded<unknown>;
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-kiosk-title font-bold">{t('title')}</h1>
      <form role="search" onSubmit={submit} className="flex gap-3">
        <input
          type="search"
          aria-label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          value={draft}
          maxLength={60}
          enterKeyHint="search"
          onChange={(e) => setDraft(e.target.value)}
          className={fieldClass('kiosk')}
        />
        <Button type="submit" variant="ink" className="min-h-14 rounded-input px-6 text-kiosk-body">
          {d('search')}
        </Button>
      </form>
      <CategoryChips value="malls" onChange={(c) => c !== 'malls' && router.push(`/kiosk/discover?cat=${c}`)} />

      {q ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-kiosk-body font-bold">{t('brandTitle', { q })}</h2>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setDraft('');
            }}
            className={buttonClass('secondary', 'default', 'min-h-14 px-5')}
          >
            {t('backToList')}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <label className="inline-flex min-h-14 items-center gap-3 text-kiosk-small font-bold">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} className="size-7 accent-ink" />
            {d('openNow')}
          </label>
          <span className="text-kiosk-small text-ink-muted">{t('scope')}</span>
        </div>
      )}
      {q ? null : <p className="text-kiosk-small font-bold">{t('notComplete')}</p>}

      <MapView fake={fake} hotel={hotel} pins={pins} activeId={active} onPin={onPin} className="h-[clamp(260px,30vh,560px)]" />

      {failure.status === 'loading' ? <LoadingState label={q ? t('searching') : t('loading')} /> : null}
      {failure.status === 'error' ? (
        failure.error === 'maps_unavailable' ? (
          <div role="alert" className="flex items-center gap-6 rounded-tile border-3 border-peach bg-white p-6">
            <p className="flex-1 text-kiosk-body">{errorText(failure)}</p>
            <div className="flex flex-col items-center gap-2 text-center text-kiosk-small">
              <QrCodeClient value={mapsSearchUrl(q ? `${q} mall Kuala Lumpur` : "shopping malls near MoMo's Kuala Lumpur")} label={t('mallsQr')} size={170} />
              {d('mapsQrHint')}
            </div>
          </div>
        ) : (
          <ErrorState message={errorText(failure)} onRetry={() => setAttempt((n) => n + 1)} />
        )
      ) : null}

      {q && brandResult ? <BrandResults result={brandResult} q={q} onMore={() => void loadMore()} loadingMore={extra?.loading} /> : null}

      {!q && list.status === 'ok' ? (
        <>
          {malls.length === 0 ? <p className="rounded-tile bg-white p-6 text-kiosk-body">{d('empty')}</p> : null}
          <ol className="flex flex-col gap-4">
            {malls.map((m, i) => (
              <PlaceCardItem
                key={m.id}
                n={i + 1}
                place={m}
                active={m.id === active}
                href={`/kiosk/malls/${encodeURIComponent(m.id)}`}
                distanceText={t('straight', { distance: distance(m.distanceM) })}
                extra={
                  m.directory ? (
                    <span className="self-start rounded-full bg-sage px-2.5 py-0.5 text-[15px] font-bold">✓ {t('directoryBadge')}</span>
                  ) : null
                }
              />
            ))}
          </ol>
          {lastPage?.nextPageToken ? (
            <button type="button" onClick={() => void loadMore()} disabled={extra?.loading} className={buttonClass('secondary', 'kiosk', 'self-center')}>
              {t('more')}
            </button>
          ) : malls.length > 0 ? (
            <p className="text-center text-kiosk-small text-ink-muted">{t('end')}</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
