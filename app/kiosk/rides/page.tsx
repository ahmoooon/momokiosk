import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { AirportPicker } from '@/components/kiosk/maps/AirportPicker';
import { AirportRoutes } from '@/components/kiosk/maps/AirportRoutes';
import { GrabGuide } from '@/components/kiosk/maps/GrabGuide';
import { AIRPORTS, isAirportKey } from '@/lib/maps/airports';
import { hotel } from '@/lib/maps/hotel';
import { PHOTOS } from '@/lib/photos';

/** Rides (spec §5.4): `?airport=klia1|klia2|subang`, live routes there, and how to get a Grab. */
export default async function RidesPage({ searchParams }: PageProps<'/kiosk/rides'>) {
  const { airport } = await searchParams;
  const key = isAirportKey(airport) ? airport : 'klia1';
  const t = await getTranslations('kiosk.rides');
  const a = AIRPORTS[key];
  return (
    <KioskPage>
      <div className="flex flex-col gap-6">
        <div className="relative -mx-[clamp(1.5rem,4vw,3.5rem)] -mt-2 h-[130px] overflow-hidden border-y-3 border-ink">
          <Image src={PHOTOS.train.src960} alt="" fill sizes="100vw" className="object-cover" preload />
        </div>
        <h1 className="text-sign">{t('title')}</h1>
        <p className="text-kiosk-body">{t('intro')}</p>
        <AirportPicker value={key} />
        <AirportRoutes key={key} place={{ id: a.placeId, name: t(`airports.${key}`) }} hotel={hotel()} />
        <GrabGuide dropOff={a.dropOff} />
      </div>
    </KioskPage>
  );
}
