import { getTranslations } from 'next-intl/server';
import { RoomTypeCard } from '@/components/book/RoomTypeCard';
import { SearchForm } from '@/components/book/SearchForm';
import Image from 'next/image';
import { listRoomTypes } from '@/lib/db/availability';
import { MOMO_PHOTOS } from '@/lib/photos';

const TONES = ['bg-butter', 'bg-sage', 'bg-peach'];

export default async function BookHome() {
  const [t, types] = await Promise.all([getTranslations('book'), listRoomTypes()]);
  return (
    <div className="flex flex-col gap-10">
      <div className="relative -mx-6 -mt-10 overflow-hidden border-b-3 border-ink bg-ink text-cream sm:mx-0 sm:mt-0 sm:rounded-card sm:border-3">
        <Image src={MOMO_PHOTOS.hero1.src960} alt={MOMO_PHOTOS.hero1.alt} fill sizes="(min-width: 72rem) 72rem, 100vw" className="object-cover" preload />
        <div className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/40 to-ink/10" />
        <div className="relative flex min-h-80 max-w-2xl flex-col justify-end gap-3 p-6 pb-20 sm:p-10 sm:pb-24">
          <h1 className="text-4xl sm:text-6xl">{t('title')}</h1>
          <p className="text-lg">{t('intro')}</p>
        </div>
      </div>
      <div className="relative z-10 -mt-24 sm:mx-6">
        <SearchForm />
      </div>
      <section className="flex flex-col gap-4">
        <h2 className="text-3xl">{t('roomTypesHeading')}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {types.map((offer, i) => (
            <RoomTypeCard key={offer.id} offer={offer} tone={TONES[i] ?? 'bg-cream'} />
          ))}
        </div>
      </section>
    </div>
  );
}
