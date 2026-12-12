import type { Hotel } from './hotel.ts';
import type { RouteMode } from './route.ts';

const TRAVEL_MODE: Record<RouteMode, string> = { walk: 'walking', drive: 'driving', transit: 'transit' };

/** Google Maps directions from MoMo's (Maps URLs, api=1): opens the app on the guest's phone. */
export function directionsUrl({ origin, place, mode }: { origin: Hotel; place: { id: string; name: string }; mode: RouteMode }): string {
  const p = new URLSearchParams({
    api: '1',
    origin: `${origin.lat},${origin.lng}`,
    origin_place_id: origin.placeId,
    destination: place.name,
    destination_place_id: place.id,
    travelmode: TRAVEL_MODE[mode],
  });
  return `https://www.google.com/maps/dir/?${p}`;
}

export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`;
}
