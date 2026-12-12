import nearby from '../../tests/fixtures/maps/nearby.json' with { type: 'json' };
import routeDrive from '../../tests/fixtures/maps/route-drive.json' with { type: 'json' };
import routeTransit from '../../tests/fixtures/maps/route-transit.json' with { type: 'json' };
import routeWalk from '../../tests/fixtures/maps/route-walk.json' with { type: 'json' };
import text from '../../tests/fixtures/maps/text.json' with { type: 'json' };
import { MapsUnavailable, type RawPlace, type RawRoute } from './types.ts';

/**
 * Stand-in Google for Playwright (MAPS_FAKE=1). Special queries: `e2e-quota`
 * (quota error), `e2e-none` (no results), `e2e-bare` (no photo, hours or
 * rating). Place `fake-noroute` has no route in any mode.
 */
const TEXT = text as Record<string, RawPlace[]>;
const NEARBY = nearby as Record<string, RawPlace[]>;
const ALL: RawPlace[] = [...Object.values(TEXT).flat(), ...Object.values(NEARBY).flat()];
const ROUTES: Record<string, { routes?: RawRoute[] }> = { WALK: routeWalk, DRIVE: routeDrive, TRANSIT: routeTransit };

const openOnly = (places: RawPlace[], openNow: unknown) =>
  openNow ? places.filter((p) => p.currentOpeningHours?.openNow === true) : places;

export async function fakeSearchText(body: object): Promise<{ places?: RawPlace[] }> {
  const { textQuery, openNow } = body as { textQuery?: string; openNow?: boolean };
  if (textQuery === 'e2e-quota') throw new MapsUnavailable('fake quota');
  if (textQuery === 'e2e-none') return {};
  return { places: openOnly(TEXT[textQuery ?? ''] ?? TEXT.default, openNow) };
}

export async function fakeSearchNearby(body: object): Promise<{ places?: RawPlace[] }> {
  const { includedTypes } = body as { includedTypes?: string[] };
  return { places: NEARBY[includedTypes?.[0] ?? ''] ?? [] };
}

export async function fakePlaceDetails(id: string): Promise<RawPlace> {
  const found = ALL.find((p) => p.id === id);
  if (found) return found;
  return {
    id,
    displayName: { text: 'Test place' },
    formattedAddress: 'Kuala Lumpur',
    location: { latitude: 2.75, longitude: 101.7 },
    primaryTypeDisplayName: { text: 'Place' },
  };
}

export async function fakeComputeRoute(body: object): Promise<{ routes?: RawRoute[] }> {
  const { destination, travelMode } = body as { destination?: { placeId?: string }; travelMode?: string };
  if (destination?.placeId === 'fake-noroute') return {};
  return ROUTES[travelMode ?? ''] ?? {};
}
