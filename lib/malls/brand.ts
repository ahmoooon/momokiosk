import { listDirectories, searchDirectory, type DirectoryHit } from '../db/malls.ts';
import { MapsUnavailable, placeBasics, searchText } from '../maps/google.ts';
import type { Hotel } from '../maps/hotel.ts';
import { haversineM, type LatLng } from '../maps/place-card.ts';
import type { RawPlace } from '../maps/types.ts';
import { MALL_RADIUS_M, rectangleAround } from './list.ts';
import { containsWords, joinDirectory } from './match.ts';

/**
 * Brand search across malls or inside one (M6 spec §5.4), from two labelled
 * sources: Google's `containingPlaces` ("Confirmed on Google Maps") and the
 * imported mall directories ("Listed in mall directory, as of <date>").
 */
export const NEAR_M = 300;
/** Mall names looked up per search (Place Details, small mask). */
export const MAX_MALL_LOOKUPS = 5;

export type StoreHit = {
  placeId: string | null;
  name: string;
  address: string;
  distanceM: number | null;
  google: 'inside' | 'near' | null;
  directory: { name: string; lot: string | null; importedAt: string; sourceUrl: string } | null;
};
export type MallGroup = {
  mall: { id: string; name: string; distanceM: number | null; location: LatLng | null; hasDirectory: boolean };
  stores: StoreHit[];
};
export type BrandResult = { groups: MallGroup[]; outside: StoreHit[]; google: 'ok' | 'unavailable'; nextPageToken: string | null };

type MallInfo = { name: string; location: LatLng | null };
export type BrandArgs = {
  q: string;
  places: RawPlace[];
  directory: DirectoryHit[];
  malls: Map<string, MallInfo>;
  /** Malls whose directory we hold, so a mall with no listing for this brand isn't called "No directory imported". */
  directoryMallIds: Set<string>;
  mallId?: string;
  mallLocation?: LatLng | null;
  hotel: LatLng;
  google: 'ok' | 'unavailable';
  nextPageToken: string | null;
};

const loc = (p: RawPlace): LatLng | null => (p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null);
const dirOf = (h: DirectoryHit): StoreHit['directory'] => ({ name: h.name, lot: h.lot, importedAt: h.importedAt, sourceUrl: h.sourceUrl });

/** Pure: groups Google stores and directory entries by mall and labels each by its source. */
export function buildBrandResult(a: BrandArgs): BrandResult {
  const groups = new Map<string, { google: { place: RawPlace; label: 'inside' | 'near' }[] }>();
  const outside: StoreHit[] = [];
  const group = (id: string) => groups.get(id) ?? groups.set(id, { google: [] }).get(id)!;
  const storeHit = (p: RawPlace, label: StoreHit['google']): StoreHit => {
    const l = loc(p);
    return { placeId: p.id, name: p.displayName?.text ?? '', address: p.formattedAddress ?? '', distanceM: l ? haversineM(a.hotel, l) : null, google: label, directory: null };
  };

  for (const p of a.places) {
    if (!containsWords(p.displayName?.text ?? '', a.q)) continue; // Google's fuzzy matches
    const inside = (p.containingPlaces ?? []).map((c) => c.id);
    if (a.mallId) {
      const l = loc(p);
      if (inside.includes(a.mallId)) group(a.mallId).google.push({ place: p, label: 'inside' });
      else if (inside.length === 0 && l && a.mallLocation && haversineM(l, a.mallLocation) <= NEAR_M) group(a.mallId).google.push({ place: p, label: 'near' });
      continue;
    }
    const mall = inside.find((id) => a.malls.has(id)) ?? inside[0];
    if (mall) group(mall).google.push({ place: p, label: 'inside' });
    else outside.push(storeHit(p, null));
  }

  const directory = a.mallId ? a.directory.filter((h) => h.placeId === a.mallId) : a.directory;
  for (const h of directory) group(h.placeId);

  const result: MallGroup[] = [...groups.entries()].map(([id, g]) => {
    const hits = directory.filter((h) => h.placeId === id);
    const used = new Set<DirectoryHit>();
    const stores = g.google.map(({ place, label }) => {
      const s = storeHit(place, label);
      const joined = label === 'inside' || a.mallId ? joinDirectory(s.name, hits, used) : null;
      return { ...s, directory: joined ? dirOf(joined) : null };
    });
    const rest = hits
      .filter((h) => !used.has(h))
      .sort((x, y) => x.name.localeCompare(y.name))
      .map((h): StoreHit => ({ placeId: null, name: h.name, address: '', distanceM: null, google: null, directory: dirOf(h) }));
    const info = a.malls.get(id);
    const location = info?.location ?? (id === a.mallId ? (a.mallLocation ?? null) : null);
    const name = info?.name || hits[0]?.mallName || '';
    return {
      mall: { id, name, distanceM: location ? haversineM(a.hotel, location) : null, location, hasDirectory: a.directoryMallIds.has(id) },
      stores: [...stores, ...rest],
    };
  });
  result.sort((x, y) => (x.mall.distanceM ?? Infinity) - (y.mall.distanceM ?? Infinity));
  outside.sort((x, y) => (x.distanceM ?? Infinity) - (y.distanceM ?? Infinity));
  return { groups: result, outside: a.mallId ? [] : outside, google: a.google, nextPageToken: a.nextPageToken };
}

export type BrandInput = { q: string; mallId?: string; pageToken?: string; lang: string };

/** Google first (one Text Search with containingPlaces); if Google is unavailable, directory listings only. */
export async function brandSearch(input: BrandInput, h: Hotel): Promise<BrandResult> {
  const [directory, directories] = await Promise.all([searchDirectory(input.q, input.mallId), listDirectories()]);
  const directoryMallIds = new Set(directories.filter((d) => d.importedAt).map((d) => d.placeId));
  const malls = new Map<string, MallInfo>();
  let places: RawPlace[] = [];
  let nextPageToken: string | null = null;
  let google: 'ok' | 'unavailable' = 'ok';
  let mallLocation: LatLng | null = null;
  try {
    if (input.mallId) {
      const m = await placeBasics(input.mallId, input.lang);
      malls.set(m.id, { name: m.name, location: m.location });
      mallLocation = m.location;
    }
    const body = {
      textQuery: input.q,
      pageSize: 20,
      regionCode: 'MY',
      languageCode: input.lang,
      ...(input.mallId && mallLocation
        ? { locationBias: { circle: { center: { latitude: mallLocation.lat, longitude: mallLocation.lng }, radius: 1000 } } }
        : { locationRestriction: { rectangle: rectangleAround(h, MALL_RADIUS_M) } }),
      ...(!input.mallId && input.pageToken ? { pageToken: input.pageToken } : {}),
    };
    const raw = await searchText(body, { extra: ['containingPlaces'] });
    places = (raw.places ?? []).filter((p) => {
      const l = loc(p);
      return !l || haversineM(h, l) <= MALL_RADIUS_M;
    });
    nextPageToken = input.mallId ? null : (raw.nextPageToken ?? null);
    if (!input.mallId) {
      const ids = [
        ...new Set([
          ...places.filter((p) => containsWords(p.displayName?.text ?? '', input.q)).flatMap((p) => (p.containingPlaces ?? []).map((c) => c.id)),
          ...directory.map((d) => d.placeId),
        ]),
      ].slice(0, MAX_MALL_LOOKUPS);
      const found = await Promise.all(ids.map((id) => placeBasics(id, input.lang).catch(() => null)));
      for (const m of found) if (m) malls.set(m.id, { name: m.name, location: m.location });
    }
  } catch (e) {
    if (!(e instanceof MapsUnavailable)) throw e;
    console.error('maps unavailable (brand search):', e.message);
    google = 'unavailable';
    places = [];
    nextPageToken = null;
  }
  return buildBrandResult({
    q: input.q,
    places,
    directory,
    malls,
    directoryMallIds,
    mallId: input.mallId,
    mallLocation,
    hotel: h,
    google,
    nextPageToken,
  });
}
