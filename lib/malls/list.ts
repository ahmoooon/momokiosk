import { listDirectories } from '../db/malls.ts';
import { searchText } from '../maps/google.ts';
import type { Hotel } from '../maps/hotel.ts';
import { toPlaceCard, type LatLng, type PlaceCard } from '../maps/place-card.ts';

/** Malls within 20 km of MoMo's (brief M6). */
export const MALL_RADIUS_M = 20_000;
const M_PER_DEG_LAT = 111_320;

/** The rectangle around a circle: Text Search can only be restricted to a rectangle; the circle is applied after. */
export function rectangleAround(c: LatLng, radiusM: number) {
  const dLat = radiusM / M_PER_DEG_LAT;
  const dLng = radiusM / (M_PER_DEG_LAT * Math.cos((c.lat * Math.PI) / 180));
  return {
    low: { latitude: c.lat - dLat, longitude: c.lng - dLng },
    high: { latitude: c.lat + dLat, longitude: c.lng + dLng },
  };
}

export type MallListInput = { openNow: boolean; lang: string; pageToken?: string };

/** One page (20) of shopping malls around MoMo's, nearest first. Every other field must match between pages. */
export function mallListRequest(input: MallListInput, h: Hotel): Record<string, unknown> {
  return {
    textQuery: 'shopping mall',
    includedType: 'shopping_mall',
    strictTypeFiltering: true,
    locationRestriction: { rectangle: rectangleAround(h, MALL_RADIUS_M) },
    rankPreference: 'DISTANCE',
    pageSize: 20,
    regionCode: 'MY',
    languageCode: input.lang,
    ...(input.openNow ? { openNow: true } : {}),
    ...(input.pageToken ? { pageToken: input.pageToken } : {}),
  };
}

export type MallCard = PlaceCard & { directory: { importedAt: string; storeCount: number } | null };

/** A page of malls within 20 km, deduplicated, nearest first, marked when we hold their store directory. */
export async function listMalls(input: MallListInput, h: Hotel, now: Date): Promise<{ malls: MallCard[]; nextPageToken: string | null }> {
  const [raw, directories] = await Promise.all([searchText(mallListRequest(input, h)), listDirectories()]);
  const imported = new Map(directories.filter((d) => d.importedAt).map((d) => [d.placeId, d]));
  const seen = new Set<string>();
  const malls = (raw.places ?? [])
    .map((p) => toPlaceCard(p, h, now))
    .filter((c) => c.distanceM <= MALL_RADIUS_M && (!input.openNow || c.openNow === true))
    .filter((c) => !seen.has(c.id) && seen.add(c.id))
    .sort((a, b) => a.distanceM - b.distanceM)
    .map((c): MallCard => {
      const d = imported.get(c.id);
      return { ...c, directory: d ? { importedAt: d.importedAt!, storeCount: d.storeCount } : null };
    });
  return { malls, nextPageToken: raw.nextPageToken ?? null };
}
