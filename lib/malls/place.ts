import { listDirectories, searchDirectory, type DirectoryInfo } from '../db/malls.ts';
import { placeBasics, placeDetails } from '../maps/google.ts';
import type { Hotel } from '../maps/hotel.ts';
import { haversineM, toPlaceCard, type PlaceCard } from '../maps/place-card.ts';
import { routeFromHotel } from '../maps/route.ts';
import { NEAR_M, type StoreHit } from './brand.ts';
import { joinDirectory } from './match.ts';

/** Photos shown on the mall page (brief: at most 5 per result set). */
export const MALL_PHOTOS = 5;

export type MallDetail = {
  mall: PlaceCard & { weekHours: string[] | null; photos: { name: string; attribution: string | null }[]; website: string | null };
  /** Road distance and drive time from MoMo's; null when Routes has none. Labelled "by road", apart from the straight line. */
  road: { distanceM: number; durationS: number } | null;
  directory: DirectoryInfo | null;
};

/** The mall page (spec §5.5): live details, up to 5 photos, the drive from MoMo's, our directory snapshot. */
export async function mallDetail(id: string, lang: string, h: Hotel, now: Date): Promise<MallDetail> {
  const [raw, directories] = await Promise.all([placeDetails(id, lang, { extra: ['websiteUri'] }), listDirectories()]);
  const road = await routeFromHotel(h.placeId, id, 'drive', lang).catch((e: Error) => {
    console.error('mall road distance failed:', e.message);
    return null;
  });
  const days = raw.currentOpeningHours?.weekdayDescriptions;
  return {
    mall: {
      ...toPlaceCard(raw, h, now),
      weekHours: days && days.length === 7 ? days : null,
      photos: (raw.photos ?? []).slice(0, MALL_PHOTOS).map((p) => ({ name: p.name, attribution: p.authorAttributions?.[0]?.displayName ?? null })),
      website: raw.websiteUri ?? null,
    },
    road: road ? { distanceM: road.distanceM, durationS: road.durationS } : null,
    directory: directories.find((d) => d.placeId === id && d.importedAt) ?? null,
  };
}

export type StoreDetail = {
  store: PlaceCard;
  mall: { id: string; name: string };
  google: 'inside' | 'near' | null;
  directory: StoreHit['directory'];
};

/** The store page (spec §5.6). `q` is the brand the guest searched, to find the store's directory entry. */
export async function storeDetail(storeId: string, mallId: string, q: string | null, lang: string, h: Hotel, now: Date): Promise<StoreDetail> {
  const [raw, mall, hits] = await Promise.all([
    placeDetails(storeId, lang, { extra: ['containingPlaces'] }),
    placeBasics(mallId, lang),
    q ? searchDirectory(q, mallId) : Promise.resolve([]),
  ]);
  const store = toPlaceCard(raw, h, now);
  const inside = (raw.containingPlaces ?? []).some((c) => c.id === mallId);
  const near = !inside && (raw.containingPlaces ?? []).length === 0 && mall.location !== null && haversineM(store.location, mall.location) <= NEAR_M;
  const joined = joinDirectory(store.name, hits, new Set());
  return {
    store,
    mall: { id: mall.id, name: mall.name },
    google: inside ? 'inside' : near ? 'near' : null,
    directory: joined ? { name: joined.name, lot: joined.lot, importedAt: joined.importedAt, sourceUrl: joined.sourceUrl } : null,
  };
}
