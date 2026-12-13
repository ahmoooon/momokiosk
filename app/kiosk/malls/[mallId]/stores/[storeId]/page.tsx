import { notFound } from 'next/navigation';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { StoreScreen } from '@/components/kiosk/malls/StoreScreen';
import { BackToPrevious } from '@/components/kiosk/maps/BackToPrevious';
import { PLACE_ID } from '@/lib/maps/api';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** One store in a mall (M6): `/kiosk/malls/<mallId>/stores/<storeId>?q=<brand>`. */
export default async function StorePage({ params, searchParams }: PageProps<'/kiosk/malls/[mallId]/stores/[storeId]'>) {
  const [{ mallId, storeId }, query] = await Promise.all([params, searchParams]);
  const mall = PLACE_ID.safeParse(decodeURIComponent(mallId));
  const store = PLACE_ID.safeParse(decodeURIComponent(storeId));
  if (!mall.success || !store.success) notFound();
  return (
    <KioskPage>
      <BackToPrevious fallback={`/kiosk/malls/${encodeURIComponent(mall.data)}`} />
      <StoreScreen key={store.data} mallId={mall.data} storeId={store.data} q={(one(query.q) ?? '').trim().slice(0, 60)} />
    </KioskPage>
  );
}
