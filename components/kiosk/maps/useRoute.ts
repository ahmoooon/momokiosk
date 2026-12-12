'use client';

import { useLocale } from 'next-intl';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ApiErrorCode } from '@/lib/api-errors';
import type { KioskResult } from '@/lib/kiosk/api';
import { mapsGet, mapsPeek } from '@/lib/kiosk/maps-client';
import type { RouteMode, RouteView } from '@/lib/maps/route';

export type RouteState =
  | { status: 'loading' }
  | { status: 'ok'; route: RouteView | null }
  | { status: 'error'; error: ApiErrorCode; retryAfterSec?: number };

const toState = (res: KioskResult<{ route: RouteView | null }>): RouteState =>
  res.ok ? { status: 'ok', route: res.data.route } : { status: 'error', error: res.error, retryAfterSec: res.retryAfterSec };

/**
 * The route from MoMo's to a place by one mode. Answers are kept in the kiosk's
 * memory (lib/kiosk/maps-client), so switching modes, airports or screens back
 * and forth asks Google once. A failure is not kept and is not retried on its
 * own: the guest taps Retry.
 */
export function useRoute(placeId: string, mode: RouteMode): { state: RouteState; retry: () => void } {
  const locale = useLocale();
  const path = `/api/maps/route?${new URLSearchParams({ placeId, mode, lang: locale })}`;
  const [answer, setAnswer] = useState<{ path: string; attempt: number; state: RouteState } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const state: RouteState = useMemo(() => {
    if (answer?.path === path && answer.attempt === attempt) return answer.state;
    const cached = mapsPeek<{ route: RouteView | null }>(path);
    return cached ? toState(cached) : { status: 'loading' };
  }, [answer, path, attempt]);

  useEffect(() => {
    let current = true;
    void mapsGet<{ route: RouteView | null }>(path).then((res) => {
      if (current) setAnswer({ path, attempt, state: toState(res) });
    });
    return () => {
      current = false;
    };
  }, [path, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
