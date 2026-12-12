import { KioskPage } from '@/components/kiosk/KioskPage';
import { DiscoverScreen } from '@/components/kiosk/maps/DiscoverScreen';
import { DEFAULT_CATEGORY, isCategory } from '@/lib/maps/categories';
import { isMapsFake } from '@/lib/maps/google';
import { hotel } from '@/lib/maps/hotel';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Discover KL: `?mode=discover&cat=&q=&openNow=1`. `mode` leaves room for Ask MoMo (M4) and malls (M6). */
export default async function DiscoverPage({ searchParams }: PageProps<'/kiosk/discover'>) {
  const params = await searchParams;
  const cat = one(params.cat);
  const q = (one(params.q) ?? '').trim().slice(0, 100);
  const h = hotel();
  return (
    <KioskPage>
      <DiscoverScreen
        initial={{ cat: isCategory(cat) ? cat : DEFAULT_CATEGORY, q, openNow: one(params.openNow) === '1' }}
        fake={isMapsFake()}
        hotel={{ lat: h.lat, lng: h.lng }}
      />
    </KioskPage>
  );
}
