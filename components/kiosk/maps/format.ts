'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useCallback } from 'react';

/** "650 m" / "1.2 km", in the kiosk's language. */
export function useDistance(): (m: number) => string {
  const format = useFormatter();
  return useCallback(
    (m: number) =>
      m < 1000
        ? format.number(Math.round(m / 10) * 10, { style: 'unit', unit: 'meter', unitDisplay: 'short' })
        : format.number(m / 1000, { style: 'unit', unit: 'kilometer', unitDisplay: 'short', maximumFractionDigits: m < 10_000 ? 1 : 0 }),
    [format],
  );
}

/** "12 min" / "1 h 12 min". */
export function useDuration(): (s: number) => string {
  const t = useTranslations('kiosk.route');
  return useCallback(
    (s: number) => {
      const total = Math.max(1, Math.round(s / 60));
      return total < 60 ? t('minutes', { m: total }) : t('hoursMinutes', { h: Math.floor(total / 60), m: total % 60 });
    },
    [t],
  );
}
