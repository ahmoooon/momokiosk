import { getFormatter, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { RoomTypeCard } from '@/components/book/RoomTypeCard';
import { SearchForm } from '@/components/book/SearchForm';
import { ButtonLink } from '@/components/ui/Button';
import { param, parseStayParams, stayQuery } from '@/lib/book-params';
import { getAvailability } from '@/lib/db/availability';
import { validateStay } from '@/lib/db/stay-rules';
import { DAY_FORMAT, MONEY_FORMAT, dayToDate } from '@/lib/i18n/format';
import { klToday, nightsBetween } from '@/lib/time';

export default async function SelectRoom({ searchParams }: PageProps<'/book/select'>) {
  const sp = await searchParams;
  const t = await getTranslations();
  const format = await getFormatter();
  const stay = parseStayParams(sp);
  const problem = stay ? validateStay(stay, klToday()) : 'departure_before_arrival';
  if (!stay || problem) {
    return (
      <div className="flex flex-col gap-6">
        <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 font-bold">
          {stay && problem ? t(`errors.${problem}`) : t('book.invalidLink')}
        </p>
        <SearchForm initial={stay ?? undefined} />
      </div>
    );
  }

  const nights = nightsBetween(stay.arrival, stay.departure);
  const offers = await getAvailability(stay.arrival, stay.departure);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl">{t('book.select.title')}</h1>
          <p className="text-ink-muted">
            {t('book.select.stay', {
              nights,
              guests: stay.guests,
              arrival: format.dateTime(dayToDate(stay.arrival), DAY_FORMAT),
              departure: format.dateTime(dayToDate(stay.departure), DAY_FORMAT),
            })}
          </p>
        </div>
        <Link href="/book" className="min-h-11 content-center underline underline-offset-4">
          {t('book.select.changeDates')}
        </Link>
      </div>
      {param(sp, 'error') === 'no_availability' ? (
        <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 font-bold">
          {t('book.select.soldOutBetweenSteps')}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {offers.map((offer, i) => {
          const fits = stay.guests <= offer.capacity;
          const total = offer.demoRateMyr * nights;
          return (
            <RoomTypeCard key={offer.id} offer={offer} tone={['bg-butter', 'bg-sage', 'bg-peach'][i] ?? 'bg-cream'}>
              <div className="flex flex-col gap-3 border-t-2 border-ink/15 pt-4">
                <p className="flex justify-between gap-2">
                  <span className={offer.available > 0 ? 'font-bold' : 'font-bold text-danger'}>
                    {offer.available > 0 ? t('book.select.left', { count: offer.available }) : t('book.select.soldOut')}
                  </span>
                  <span className="tabular-nums">{t('book.select.total', { total: format.number(total, MONEY_FORMAT) })}</span>
                </p>
                {!fits ? <p className="text-sm text-ink-muted">{t('book.select.tooSmall', { count: offer.capacity })}</p> : null}
                {offer.available > 0 && fits ? (
                  <ButtonLink href={`/book/details?${stayQuery(stay, { type: offer.id })}`}>{t('book.select.choose')}</ButtonLink>
                ) : null}
              </div>
            </RoomTypeCard>
          );
        })}
      </div>
    </div>
  );
}
