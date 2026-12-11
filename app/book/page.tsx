import { getTranslations } from 'next-intl/server';
import { RoomTypeCard } from '@/components/book/RoomTypeCard';
import { SearchForm } from '@/components/book/SearchForm';
import { listRoomTypes } from '@/lib/db/availability';

export default async function BookHome() {
  const [t, types] = await Promise.all([getTranslations('book'), listRoomTypes()]);
  return (
    <div className="flex flex-col gap-10">
      <div className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-4xl font-bold [font-stretch:87.5%] sm:text-5xl">{t('title')}</h1>
        <p className="text-lg text-ink-muted">{t('intro')}</p>
      </div>
      <SearchForm />
      <section className="flex flex-col gap-4">
        <h2 className="border-b border-ink pb-3 text-xl font-semibold">{t('roomTypesHeading')}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {types.map((offer) => (
            <RoomTypeCard key={offer.id} offer={offer} />
          ))}
        </div>
      </section>
    </div>
  );
}
