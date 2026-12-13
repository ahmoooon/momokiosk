'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useCallback } from 'react';
import type { StoreHit } from '@/lib/malls/brand';
import { KL_TZ } from '@/lib/time';

/** "14 Dec 2026", the day a directory was imported, in KL time. */
export function useDirectoryDate(): (iso: string) => string {
  const format = useFormatter();
  return useCallback((iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short', year: 'numeric', timeZone: KL_TZ }), [format]);
}

const pill = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[15px] font-bold';
const yes = `${pill} bg-sage`;
const no = `${pill} border-2 border-ink bg-white`;

/**
 * Where a store listing comes from (spec §5.3): "Confirmed on Google Maps"
 * only when Google places it inside the mall, "Near <mall>" otherwise, and
 * "Listed in mall directory, as of <date>" with the lot when the mall's own
 * directory lists it. Never "inside" on our own say-so.
 */
export function SourceLabels({ hit, mallName, hasDirectory }: { hit: StoreHit; mallName: string | null; hasDirectory: boolean }) {
  const t = useTranslations('kiosk.malls');
  const date = useDirectoryDate();
  return (
    <span className="flex flex-col gap-1.5">
      <span className="flex flex-wrap gap-2">
        {hit.google === 'inside' ? <span className={yes}>✓ {t('confirmed')}</span> : null}
        {hit.google === 'near' && mallName ? <span className={`${pill} bg-butter`}>{t('near', { mall: mallName })}</span> : null}
        {hit.google === null && hit.placeId === null ? <span className={no}>{t('notConfirmed')}</span> : null}
        {hit.directory ? <span className={yes}>✓ {t('listed', { date: date(hit.directory.importedAt) })}</span> : null}
        {!hit.directory && !hasDirectory && mallName ? <span className={no}>{t('noDirectory')}</span> : null}
      </span>
      {hit.directory?.lot ? <span className="text-kiosk-small text-ink-muted">{hit.directory.lot}</span> : null}
    </span>
  );
}
