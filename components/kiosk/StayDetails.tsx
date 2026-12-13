'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import type { StaySummary } from '@/lib/db/reservations';
import { DAY_FORMAT, dayToDate } from '@/lib/i18n/format';

/** The v4 booking card: found, welcome, the stay's facts, then make the key card. */
export function StayDetails({ stay, onConfirm, onNotMe }: { stay: StaySummary; onConfirm: () => void; onNotMe: () => void }) {
  const t = useTranslations('kiosk.checkin');
  const format = useFormatter();
  const small = 'text-kiosk-small text-ink-muted';
  const big = 'font-display text-[clamp(1.5rem,0.5rem+2.6vw,2.25rem)] font-extrabold tracking-tight';
  return (
    <div className="booking-card flex flex-col gap-6 rounded-card border-3 border-ink bg-cream p-[clamp(1.5rem,3.4vw,2.25rem)] shadow-slab">
      <div className="flex flex-col gap-1">
        <p className="text-kiosk-small font-bold text-ink-muted">{t('found')}</p>
        <h2 className="text-[clamp(2.25rem,0.5rem+5vw,3.5rem)] leading-none">{t('detailsTitle', { firstName: stay.firstName })}</h2>
        <p className="mt-2 text-kiosk-body">{t('detailsIntro')}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-5 border-t-[2.5px] border-ink pt-5">
        <div>
          <dt className={small}>{t('stay')}</dt>
          <dd className={big}>
            <span data-testid="nights" className="tabular-nums">
              {stay.nights}
            </span>{' '}
            {t('nightsUnit', { count: stay.nights })}
          </dd>
        </div>
        <div>
          <dt className={small}>{t('roomType')}</dt>
          <dd className={big}>{stay.roomTypeName}</dd>
        </div>
        <div>
          <dt className={small}>{t('dates')}</dt>
          <dd className="text-kiosk-body font-bold">
            {format.dateTime(dayToDate(stay.arrival), DAY_FORMAT)} – {format.dateTime(dayToDate(stay.departure), DAY_FORMAT)}
          </dd>
        </div>
        <div>
          <dt className={small}>{t('bookingId')}</dt>
          <dd className="font-mono text-kiosk-body font-bold">
            <span dir="ltr">{stay.bookingId}</span>
          </dd>
        </div>
      </dl>
      <div className="grid grid-cols-[1fr_1.6fr] gap-3">
        <Button size="kiosk" variant="secondary" onClick={onNotMe}>
          {t('notMe')}
        </Button>
        <Button size="kiosk" onClick={onConfirm}>
          {t('confirm')}
        </Button>
      </div>
    </div>
  );
}
