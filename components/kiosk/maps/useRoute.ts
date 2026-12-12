'use client';

import { useLocale } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import type { ApiErrorCode } from '@/lib/api-errors';
import { kioskFetch } from '@/lib/kiosk/api';
import type { RouteMode, RouteView } from '@/lib/maps/route';

export type RouteState =
  | { status: 'loading' }
  | { status: 'ok'; route: RouteView | null }
  | { status: 'error'; error: ApiErrorCode; retryAfterSec?: number };

/**
 * One Routes API call per place and mode while the screen is open; switching
 * back to a mode reuses it. A failure stays until the guest taps Retry, so
 * nothing re-asks Google on its own.
 */
export function useRoute(placeId: string, mode: RouteMode): { state: RouteState; retry: () => void } {
  const locale = useLocale();
  const [cache, setCache] = useState<Record<string, RouteState>>({});
  const key = `${placeId}|${mode}|${locale}`;
  const known = cache[key];

  useEffect(() => {
    if (known) return;
    let current = true;
    const qs = new URLSearchParams({ placeId, mode, lang: locale });
    void kioskFetch<{ route: RouteView | null }>(`/api/maps/route?${qs}`).then((res) => {
      if (!current) return;
      const state: RouteState = res.ok
        ? { status: 'ok', route: res.data.route }
        : { status: 'error', error: res.error, retryAfterSec: res.retryAfterSec };
      setCache((c) => ({ ...c, [key]: state }));
    });
    return () => {
      current = false;
    };
  }, [key, known, placeId, mode, locale]);

  const retry = useCallback(() => setCache((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== key))), [key]);
  return { state: known ?? { status: 'loading' }, retry };
}
