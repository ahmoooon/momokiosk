import { notFound } from 'next/navigation';
import { throwIfTestFault } from '@/lib/test-fault';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { MallScreen } from '@/components/kiosk/malls/MallScreen';
import { BackToPrevious } from '@/components/kiosk/maps/BackToPrevious';
import { PLACE_ID } from '@/lib/maps/api';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** A mall's page (M6): `/kiosk/malls/<placeId>?q=<brand>`. */
export default async function MallPage({ params, searchParams }: PageProps<'/kiosk/malls/[mallId]'>) {
  await throwIfTestFault('mall');
  const [{ mallId }, query] = await Promise.all([params, searchParams]);
  const id = PLACE_ID.safeParse(decodeURIComponent(mallId));
  if (!id.success) notFound();
  return (
    <KioskPage>
      <BackToPrevious fallback="/kiosk/discover?mode=malls" />
      <MallScreen key={id.data} mallId={id.data} initialQ={(one(query.q) ?? '').trim().slice(0, 60)} />
    </KioskPage>
  );
}
