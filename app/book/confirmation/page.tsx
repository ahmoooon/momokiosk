import { getFormatter, getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/Button';
import { QrCode } from '@/components/ui/QrCode';
import { readBookingConfirmation } from '@/lib/auth/book-confirmation';
import { getConfirmation } from '@/lib/db/reservations';
import { DAY_FORMAT, MONEY_FORMAT, dayToDate } from '@/lib/i18n/format';

export default async function Confirmation() {
  const t = await getTranslations('book');
  const format = await getFormatter();
  const id = await readBookingConfirmation();
  const booking = id ? await getConfirmation(id) : null;
  if (!booking) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p>{t('confirmation.notFound')}</p>
        <ButtonLink href="/book">{t('confirmation.bookAnother')}</ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-4xl sm:text-5xl">{t('confirmation.title')}</h1>
      <div className="booking-card grid items-start gap-8 rounded-card border-3 border-ink bg-cream p-6 shadow-slab sm:p-8 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-ink-muted">{t('confirmation.bookingId')}</p>
            <p data-testid="booking-id" className="font-mono text-4xl font-semibold tracking-wide sm:text-5xl">
              {booking.bookingId}
            </p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t-[2.5px] border-ink pt-4">
            <dt className="text-ink-muted">{t('details.roomType')}</dt>
            <dd>{booking.roomTypeName}</dd>
            <dt className="text-ink-muted">{t('confirmation.room')}</dt>
            <dd>
              <span data-testid="room-number" className="font-semibold tabular-nums">
                {booking.roomNumber}
              </span>
              <span className="block text-sm text-ink-muted">{t('confirmation.roomNote')}</span>
            </dd>
            <dt className="text-ink-muted">{t('details.dates')}</dt>
            <dd>
              {format.dateTime(dayToDate(booking.arrival), DAY_FORMAT)} – {format.dateTime(dayToDate(booking.departure), DAY_FORMAT)}
            </dd>
            <dt className="text-ink-muted">{t('details.guests')}</dt>
            <dd className="tabular-nums">{booking.guests}</dd>
            <dt className="text-ink-muted">{t('details.total')}</dt>
            <dd className="tabular-nums">MYR {format.number(booking.roomTotalMyr, MONEY_FORMAT)}</dd>
          </dl>
        </div>
        <div className="flex rotate-2 flex-col items-center gap-3 rounded-tile border-3 border-ink bg-butter p-4 shadow-small">
          <QrCode value={booking.qrToken} label={t('confirmation.qrLabel')} size={240} />
          <p className="max-w-60 text-center text-sm">{t('confirmation.showQr')}</p>
        </div>
      </div>
      <ButtonLink href="/book" variant="secondary" className="self-start">
        {t('confirmation.bookAnother')}
      </ButtonLink>
    </div>
  );
}
