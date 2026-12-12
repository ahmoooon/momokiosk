/** MoMo's, the origin of every route. Place ID and coordinates come from env (confirmed by the user 2026-12-13). */
export type Hotel = { placeId: string; lat: number; lng: number; name: string; address: string };

export const HOTEL_NAME = "MoMo's Kuala Lumpur";
export const HOTEL_ADDRESS = '316 Jalan Tuanku Abdul Rahman, Chow Kit, 50100 Kuala Lumpur';

export function hotelFrom(env: Record<string, string | undefined>): Hotel {
  const missing = ['HOTEL_PLACE_ID', 'HOTEL_LAT', 'HOTEL_LNG'].filter((n) => !env[n]?.trim());
  if (missing.length > 0) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  const lat = Number(env.HOTEL_LAT);
  const lng = Number(env.HOTEL_LNG);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error('HOTEL_LAT and HOTEL_LNG must be numbers');
  return { placeId: env.HOTEL_PLACE_ID!.trim(), lat, lng, name: HOTEL_NAME, address: HOTEL_ADDRESS };
}

export function hotel(): Hotel {
  return hotelFrom(process.env);
}
