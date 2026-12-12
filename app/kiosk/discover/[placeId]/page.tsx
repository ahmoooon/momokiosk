import { notFound } from 'next/navigation';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { BackToPrevious } from '@/components/kiosk/maps/BackToPrevious';
import { RouteScreen } from '@/components/kiosk/maps/RouteScreen';
import { PLACE_ID } from '@/lib/maps/api';
import { isMapsFake } from '@/lib/maps/google';
import { hotel } from '@/lib/maps/hotel';
import { isRouteMode } from '@/lib/maps/route';

/** Take Me There: `/kiosk/discover/<placeId>?mode=walk|drive|transit`. */
export default async function TakeMeTherePage({ params, searchParams }: PageProps<'/kiosk/discover/[placeId]'>) {
  const [{ placeId }, query] = await Promise.all([params, searchParams]);
  const id = PLACE_ID.safeParse(decodeURIComponent(placeId));
  if (!id.success) notFound();
  const mode = isRouteMode(query.mode) ? query.mode : 'walk';
  return (
    <KioskPage>
      <BackToPrevious fallback="/kiosk/discover" />
      <RouteScreen key={id.data} placeId={id.data} initialMode={mode} fake={isMapsFake()} hotel={hotel()} />
    </KioskPage>
  );
}
