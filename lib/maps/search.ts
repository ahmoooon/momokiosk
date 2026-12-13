import { searchRequest, type SearchInput } from './categories.ts';
import { searchNearby, searchText } from './google.ts';
import type { Hotel } from './hotel.ts';
import { toPlaceCard, type PlaceCard } from './place-card.ts';

/** A Discover search around MoMo's: up to 10 cards, nearest first, open-now filtered. */
export async function searchPlaces(input: SearchInput, h: Hotel, now: Date): Promise<PlaceCard[]> {
  const req = searchRequest(input, h);
  const raw = req.kind === 'text' ? await searchText(req.body) : await searchNearby(req.body);
  return (raw.places ?? [])
    .map((p) => toPlaceCard(p, h, now))
    .filter((p) => !input.openNow || p.openNow === true)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, 10);
}
