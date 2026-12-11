'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import type { StaySummary } from '@/lib/db/reservations';
import { DAY_FORMAT, dayToDate } from '@/lib/i18n/format';

export function StayDetails({ stay, onConfirm, onNotMe }: { stay: StaySummary; onConfirm: () => void; onNotMe: () => void }) {
  const t = useTranslations('kiosk.checkin');
  const format = useFormatter();
  const row = 'flex flex-col gap-1 border-b border-hairline py-4';
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-kiosk-title font-semibold [font-stretch:87.5%]">{t('detailsTitle', { firstName: stay.firstName })}</h2>
        <p className="text-kiosk-body text-ink-muted">{t('detailsIntro')}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 border-t border-ink">
        <div className={row}>
          <dt className="text-kiosk-small text-ink-muted">{t('bookingId')}</dt>
          <dd className="font-mono text-kiosk-body">{stay.bookingId}</dd>
        </div>
        <div className={row}>
          <dt className="text-kiosk-small text-ink-muted">{t('roomType')}</dt>
          <dd className="text-kiosk-body">{stay.roomTypeName}</dd>
        </div>
        <div className={row}>
          <dt className="text-kiosk-small text-ink-muted">{t('dates')}</dt>
          <dd className="text-kiosk-body">
            {format.dateTime(dayToDate(stay.arrival), DAY_FORMAT)} – {format.dateTime(dayToDate(stay.departure), DAY_FORMAT)}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-kiosk-small text-ink-muted">{t('nights')}</dt>
          <dd data-testid="nights" className="text-kiosk-body tabular-nums">
            {stay.nights}
          </dd>
        </div>
      </dl>
      <div className="grid grid-cols-2 gap-2">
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
