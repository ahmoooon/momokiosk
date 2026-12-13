import { MapsUnavailable, type RawPlace, type RawRoute } from './types.ts';
import { fakeComputeRoute, fakePlaceBasics, fakePlaceDetails, fakeSearchNearby, fakeSearchText } from './fake.ts';

/**
 * The only module that calls Google (Places API (New), Routes API). Uses the
 * server key, which never leaves the server. With MAPS_FAKE=1 (Playwright) it
 * answers from tests/fixtures/maps instead, so tests never spend quota.
 */

export { MapsUnavailable };
export type { RawPlace, RawRoute };

export function isMapsFake(): boolean {
  return process.env.MAPS_FAKE === '1';
}

const PLACE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'primaryTypeDisplayName',
  'currentOpeningHours.openNow',
  'currentOpeningHours.weekdayDescriptions',
  'rating',
  'userRatingCount',
  'photos.name',
  'photos.authorAttributions',
  'googleMapsUri',
];
const ROUTE_FIELDS = [
  'routes.distanceMeters',
  'routes.duration',
  'routes.polyline.encodedPolyline',
  'routes.travelAdvisory.transitFare',
  'routes.localizedValues.transitFare',
  'routes.legs.steps.distanceMeters',
  'routes.legs.steps.staticDuration',
  'routes.legs.steps.travelMode',
  'routes.legs.steps.navigationInstruction.instructions',
  'routes.legs.steps.transitDetails',
].join(',');

function key(): string {
  const k = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!k) throw new Error('Missing environment variables: GOOGLE_MAPS_SERVER_KEY');
  return k;
}

async function call<T>(url: string, init: { method: 'GET' | 'POST'; fieldMask?: string; body?: object }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method,
      headers: {
        'X-Goog-Api-Key': key(),
        ...(init.fieldMask ? { 'X-Goog-FieldMask': init.fieldMask } : {}),
        ...(init.body ? { 'content-type': 'application/json' } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    throw new MapsUnavailable(`network: ${(e as Error).name}`);
  }
  if (res.status === 429 || res.status >= 500) throw new MapsUnavailable(`google ${res.status}`);
  const body = (await res.json().catch(() => null)) as (T & { error?: { status?: string } }) | null;
  if (!res.ok || !body) {
    if (body?.error?.status === 'RESOURCE_EXHAUSTED') throw new MapsUnavailable('quota');
    // A 4xx we caused (bad request, key restriction) is still "unavailable" for the guest; the log says why.
    throw new MapsUnavailable(`google ${res.status} ${body?.error?.status ?? ''}`.trim());
  }
  return body;
}

const placesMask = (prefix: string) => PLACE_FIELDS.map((f) => prefix + f).join(',');

export async function searchNearby(body: object): Promise<{ places?: RawPlace[] }> {
  if (isMapsFake()) return fakeSearchNearby(body);
  return call('https://places.googleapis.com/v1/places:searchNearby', { method: 'POST', fieldMask: placesMask('places.'), body });
}

/** Fields some searches add to the usual mask (M6): `containingPlaces`, `websiteUri`. */
export type ExtraField = 'containingPlaces' | 'websiteUri';
const withExtra = (mask: string, prefix: string, extra?: ExtraField[]) => [mask, ...(extra ?? []).map((f) => prefix + f)].join(',');

/** Text Search (New); `nextPageToken` comes back when Google has another page. */
export async function searchText(body: object, opts?: { extra?: ExtraField[] }): Promise<{ places?: RawPlace[]; nextPageToken?: string }> {
  if (isMapsFake()) return fakeSearchText(body, opts?.extra);
  const fieldMask = `${withExtra(placesMask('places.'), 'places.', opts?.extra)},nextPageToken`;
  return call('https://places.googleapis.com/v1/places:searchText', { method: 'POST', fieldMask, body });
}

export async function placeDetails(id: string, lang: string, opts?: { extra?: ExtraField[] }): Promise<RawPlace> {
  if (isMapsFake()) return fakePlaceDetails(id);
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=${encodeURIComponent(lang)}&regionCode=MY`;
  return call(url, { method: 'GET', fieldMask: withExtra(placesMask(''), '', opts?.extra) });
}

/** Just a place's name and position (a small mask): names the malls `containingPlaces` points at. */
export async function placeBasics(id: string, lang: string): Promise<{ id: string; name: string; location: { lat: number; lng: number } | null }> {
  const raw: RawPlace = isMapsFake()
    ? await fakePlaceBasics(id)
    : await call(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=${encodeURIComponent(lang)}&regionCode=MY`,
        { method: 'GET', fieldMask: 'id,displayName,location' },
      );
  const loc = raw.location;
  return { id: raw.id, name: raw.displayName?.text ?? '', location: loc ? { lat: loc.latitude, lng: loc.longitude } : null };
}

export async function computeRoute(body: { destination: { placeId: string } } & Record<string, unknown>): Promise<{ routes?: RawRoute[] }> {
  if (isMapsFake()) return fakeComputeRoute(body);
  return call('https://routes.googleapis.com/directions/v2:computeRoutes', { method: 'POST', fieldMask: ROUTE_FIELDS, body });
}

/** The photo's short-lived public URL (skipHttpRedirect), so the key never reaches the browser. */
export async function photoUri(name: string, maxPx: number): Promise<string> {
  if (isMapsFake()) return '/photos/nasi-lemak-500.jpg';
  const url = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxPx}&skipHttpRedirect=true`;
  const body = await call<{ photoUri?: string }>(url, { method: 'GET' });
  if (!body.photoUri) throw new MapsUnavailable('photo without uri');
  return body.photoUri;
}
