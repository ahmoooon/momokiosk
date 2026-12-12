import { getTranslations } from 'next-intl/server';
import { BookingSummary } from '@/components/book/BookingSummary';
import { DetailsForm } from '@/components/book/DetailsForm';
import { ButtonLink } from '@/components/ui/Button';
import { param, parseStayParams } from '@/lib/book-params';
import { listRoomTypes } from '@/lib/db/availability';
import { validateStay } from '@/lib/db/stay-rules';
import { klToday, nightsBetween } from '@/lib/time';

export default async function Details({ searchParams }: PageProps<'/book/details'>) {
  const sp = await searchParams;
  const t = await getTranslations('book');
  const stay = parseStayParams(sp);
  const typeId = param(sp, 'type');
  const type = typeId ? (await listRoomTypes()).find((r) => r.id === typeId) : undefined;
  if (!stay || !type || validateStay(stay, klToday(), type.capacity)) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 font-bold">
          {t('invalidLink')}
        </p>
        <ButtonLink href="/book">{t('startAgain')}</ButtonLink>
      </div>
    );
  }
  const nights = nightsBetween(stay.arrival, stay.departure);
  const total = Math.round(type.demoRateMyr * nights * 100) / 100;
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-4xl">{t('details.pageTitle')}</h1>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]">
        <DetailsForm stay={stay} roomTypeId={type.id} totalMyr={total} />
        <BookingSummary
          roomTypeName={type.name}
          arrival={stay.arrival}
          departure={stay.departure}
          guests={stay.guests}
          nights={nights}
          rateMyr={type.demoRateMyr}
          totalMyr={total}
        />
      </div>
    </div>
  );
}
