/** Airport place IDs (looked up once, confirmed by the user 2026-12-13). Only IDs are stored, per Google's terms. */
export const AIRPORT_KEYS = ['klia1', 'klia2', 'subang'] as const;
export type AirportKey = (typeof AIRPORT_KEYS)[number];

export const AIRPORTS: Record<AirportKey, { placeId: string; name: string; dropOff: string }> = {
  klia1: {
    placeId: 'ChIJw_aELYe_zTERW_kdoxnF2zE',
    name: 'KLIA Terminal 1',
    dropOff: 'KLIA Terminal 1, Kuala Lumpur International Airport, Sepang, Malaysia',
  },
  klia2: {
    placeId: 'ChIJd15z4ZW_zTERZcqP9BDPhvo',
    name: 'KLIA Terminal 2',
    dropOff: 'KLIA Terminal 2, Kuala Lumpur International Airport, Sepang, Malaysia',
  },
  subang: {
    placeId: 'ChIJr03Y-mlOzDERlMh7TQEFEvM',
    name: 'Subang Airport (Sultan Abdul Aziz Shah)',
    dropOff: 'Sultan Abdul Aziz Shah Airport, Skypark Subang Terminal, Subang, Selangor, Malaysia',
  },
};

export function isAirportKey(x: unknown): x is AirportKey {
  return typeof x === 'string' && (AIRPORT_KEYS as readonly string[]).includes(x);
}
