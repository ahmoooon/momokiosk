import type { Hotel } from './hotel.ts';
import type { RawPlace } from './types.ts';
import { KL_OFFSET_MS } from '../time.ts';

export type LatLng = { lat: number; lng: number };

/** One result card. Built live from Google on every search; never stored (Google terms). */
export type PlaceCard = {
  id: string;
  name: string;
  category: string;
  address: string;
  location: LatLng;
  openNow: boolean | null;
  todayHours: string | null;
  rating: number | null;
  ratingCount: number | null;
  distanceM: number;
  photo: { name: string; attribution: string | null } | null;
  /** The place on Google Maps (the source link shown with AI answers). */
  mapsUrl: string | null;
};

export function haversineM(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Today's line from weekdayDescriptions (Monday first), without the "Monday: " prefix. */
export function todayHours(raw: RawPlace, now: Date): string | null {
  const days = raw.currentOpeningHours?.weekdayDescriptions;
  if (!days || days.length !== 7) return null;
  const klDay = new Date(now.getTime() + KL_OFFSET_MS).getUTCDay(); // 0 = Sunday
  const line = days[(klDay + 6) % 7];
  const i = line.indexOf(': ');
  return i >= 0 ? line.slice(i + 2) : line;
}

export function toPlaceCard(raw: RawPlace, h: Hotel, now: Date): PlaceCard {
  const location = { lat: raw.location?.latitude ?? h.lat, lng: raw.location?.longitude ?? h.lng };
  const photo = raw.photos?.[0];
  return {
    id: raw.id,
    name: raw.displayName?.text ?? '',
    category: raw.primaryTypeDisplayName?.text ?? '',
    address: raw.formattedAddress ?? '',
    location,
    openNow: raw.currentOpeningHours?.openNow ?? null,
    todayHours: todayHours(raw, now),
    rating: raw.rating ?? null,
    ratingCount: raw.userRatingCount ?? null,
    distanceM: haversineM(h, location),
    photo: photo ? { name: photo.name, attribution: photo.authorAttributions?.[0]?.displayName ?? null } : null,
    mapsUrl: raw.googleMapsUri ?? null,
  };
}
