import type { Hotel } from './hotel.ts';

/** Chips on the Discover screen, in display order. */
export const CATEGORIES = ['food', 'malls', 'cafes', 'sights', 'transit', 'airports'] as const;
export type Category = (typeof CATEGORIES)[number];
export const DEFAULT_CATEGORY: Category = 'food';

export function isCategory(x: unknown): x is Category {
  return typeof x === 'string' && (CATEGORIES as readonly string[]).includes(x);
}

const MAX_RESULTS = 10;
const RADIUS_M = 5000;

/** Nearby Search types per chip; local food uses Text Search instead (the brief's "mamak"). */
const NEARBY: Record<Exclude<Category, 'food'>, { types: string[]; radius: number }> = {
  malls: { types: ['shopping_mall'], radius: RADIUS_M },
  cafes: { types: ['cafe'], radius: RADIUS_M },
  sights: { types: ['tourist_attraction'], radius: RADIUS_M },
  transit: { types: ['subway_station', 'train_station', 'light_rail_station', 'bus_station'], radius: RADIUS_M },
  airports: { types: ['airport'], radius: 60_000 },
};
const FOOD_QUERY = 'mamak';

export type SearchInput = { cat?: Category; q?: string; openNow: boolean; lang: string };
export type SearchRequest = { kind: 'nearby' | 'text'; body: Record<string, unknown> };

/** Typed text wins over the chip. Nearby can't filter open-now, so the caller filters the results. */
export function searchRequest(input: SearchInput, h: Hotel): SearchRequest {
  const center = { latitude: h.lat, longitude: h.lng };
  const q = input.q?.trim();
  const cat = input.cat ?? DEFAULT_CATEGORY;
  if (q || cat === 'food') {
    return {
      kind: 'text',
      body: {
        textQuery: q || FOOD_QUERY,
        pageSize: MAX_RESULTS,
        languageCode: input.lang,
        regionCode: 'MY',
        locationBias: { circle: { center, radius: RADIUS_M } },
        ...(input.openNow ? { openNow: true } : {}),
      },
    };
  }
  const n = NEARBY[cat];
  return {
    kind: 'nearby',
    body: {
      includedTypes: n.types,
      maxResultCount: MAX_RESULTS,
      rankPreference: 'DISTANCE',
      languageCode: input.lang,
      regionCode: 'MY',
      locationRestriction: { circle: { center, radius: n.radius } },
    },
  };
}
