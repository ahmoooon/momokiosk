import { KioskPage } from '@/components/kiosk/KioskPage';
import { AskScreen } from '@/components/kiosk/ask/AskScreen';
import { getLocale, getTranslations } from 'next-intl/server';
import { MallsScreen } from '@/components/kiosk/malls/MallsScreen';
import { DiscoverScreen } from '@/components/kiosk/maps/DiscoverScreen';
import { popularQuestions } from '@/lib/db/ask-questions';
import { DEFAULT_CATEGORY, isCategory } from '@/lib/maps/categories';
import { isMapsFake } from '@/lib/maps/google';
import { hotel } from '@/lib/maps/hotel';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Discover KL (`?mode=discover&cat=&q=&openNow=1`), Ask MoMo (`?mode=ask`, M4) and Malls (`?mode=malls&q=&openNow=1`, M6). */
export default async function DiscoverPage({ searchParams }: PageProps<'/kiosk/discover'>) {
  const params = await searchParams;
  const cat = one(params.cat);
  const q = (one(params.q) ?? '').trim().slice(0, 100);
  const h = hotel();
  if (one(params.mode) === 'ask') {
    const samples = (await getTranslations('kiosk.ask')).raw('samples') as string[];
    // The page still works when the database does not answer: only the fixed samples show.
    const popular = await popularQuestions(await getLocale(), samples).catch(() => []);
    return (
      <KioskPage>
        <AskScreen fake={isMapsFake()} hotel={h} popular={popular} />
      </KioskPage>
    );
  }
  if (one(params.mode) === 'malls') {
    return (
      <KioskPage>
        <MallsScreen initial={{ q: q.slice(0, 60), openNow: one(params.openNow) === '1' }} fake={isMapsFake()} hotel={{ lat: h.lat, lng: h.lng }} />
      </KioskPage>
    );
  }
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
