import { searchRequest, type SearchInput } from './categories.ts';
import { searchNearby, searchText } from './google.ts';
import type { Hotel } from './hotel.ts';
import { toPlaceCard, type PlaceCard } from './place-card.ts';

/** Open-now and distance filters, nearest first, at most 10. */
export function pickResults(cards: PlaceCard[], opts: { openNow: boolean; maxDistanceM: number | null }): PlaceCard[] {
  return cards
    .filter((p) => !opts.openNow || p.openNow === true)
    .filter((p) => opts.maxDistanceM === null || p.distanceM <= opts.maxDistanceM)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, 10);
}

/** A Discover search around MoMo's: up to 10 cards, nearest first, open-now filtered. */
export async function searchPlaces(input: SearchInput, h: Hotel, now: Date): Promise<PlaceCard[]> {
  const req = searchRequest(input, h);
  const raw = req.kind === 'text' ? await searchText(req.body) : await searchNearby(req.body);
  const cards = (raw.places ?? []).map((p) => toPlaceCard(p, h, now));
  return pickResults(cards, { openNow: input.openNow, maxDistanceM: req.maxDistanceM });
}
