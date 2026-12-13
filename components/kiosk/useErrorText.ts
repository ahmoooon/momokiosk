'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useCallback } from 'react';
import type { ApiErrorCode } from '@/lib/api-errors';
import { DAY_FORMAT, dayToDate } from '@/lib/i18n/format';

/** Maps an API error code (plus extras like retryAfterSec/arrival) to guest-facing text. */
export function useErrorText() {
  const t = useTranslations('errors');
  const format = useFormatter();
  return useCallback(
    (e: { error: ApiErrorCode; retryAfterSec?: number; arrival?: string; opensAt?: string }) => {
      const minutes = Math.max(1, Math.ceil((e.retryAfterSec ?? 300) / 60));
      const date = e.arrival ? format.dateTime(dayToDate(e.arrival), DAY_FORMAT) : '';
      return t(e.error, { minutes, date, time: e.opensAt ?? '' });
    },
    [t, format],
  );
}
