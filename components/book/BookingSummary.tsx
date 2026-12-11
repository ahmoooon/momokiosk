import { useFormatter, useTranslations } from 'next-intl';
import { DAY_FORMAT, MONEY_FORMAT, dayToDate } from '@/lib/i18n/format';

export function BookingSummary(p: {
  roomTypeName: string;
  arrival: string;
  departure: string;
  guests: number;
  nights: number;
  rateMyr: number;
  totalMyr: number;
}) {
  const t = useTranslations('book.details');
  const format = useFormatter();
  const money = (n: number) => format.number(n, MONEY_FORMAT);
  return (
    <section aria-labelledby="summary-h" className="flex flex-col gap-4 border border-hairline p-5">
      <h2 id="summary-h" className="text-lg font-semibold">
        {t('summary')}
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-ink-muted">{t('roomType')}</dt>
        <dd>{p.roomTypeName}</dd>
        <dt className="text-ink-muted">{t('dates')}</dt>
        <dd>
          {format.dateTime(dayToDate(p.arrival), DAY_FORMAT)} – {format.dateTime(dayToDate(p.departure), DAY_FORMAT)}
        </dd>
        <dt className="text-ink-muted">{t('guests')}</dt>
        <dd className="tabular-nums">{p.guests}</dd>
      </dl>
      <div className="flex justify-between border-t border-hairline pt-3 text-ink-muted">
        <span>{t('nightsLine', { nights: p.nights, rate: money(p.rateMyr) })}</span>
        <span className="tabular-nums">MYR {money(p.totalMyr)}</span>
      </div>
      <div className="flex justify-between text-lg font-semibold">
        <span>{t('total')}</span>
        <span className="tabular-nums">MYR {money(p.totalMyr)}</span>
      </div>
    </section>
  );
}
