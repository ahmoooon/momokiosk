import type { RawRoute, RawStep } from './types.ts';
import { computeRoute } from './google.ts';

/** Cycling is left out: Google returned no bicycle route in KL (checked 2026-12-13). */
export const ROUTE_MODES = ['walk', 'drive', 'transit'] as const;
export type RouteMode = (typeof ROUTE_MODES)[number];
export const TRAVEL_MODE: Record<RouteMode, 'WALK' | 'DRIVE' | 'TRANSIT'> = { walk: 'WALK', drive: 'DRIVE', transit: 'TRANSIT' };

export function isRouteMode(x: unknown): x is RouteMode {
  return typeof x === 'string' && (ROUTE_MODES as readonly string[]).includes(x);
}

export type RouteStep =
  | { kind: 'walk' | 'drive'; text: string; distanceM: number; durationS: number }
  | {
      kind: 'transit';
      line: string;
      color: string | null;
      vehicle: string;
      headsign: string | null;
      from: string;
      to: string;
      stops: number | null;
      departure: string | null;
      arrival: string | null;
      durationS: number;
    };

export type RouteView = {
  mode: RouteMode;
  distanceM: number;
  durationS: number;
  polyline: string;
  fare: string | null;
  departure: string | null;
  arrival: string | null;
  steps: RouteStep[];
};

/** "KLIA Ekspres 37: Kuala Lumpur - Kuala Lumpur" reads as a timetable label: keep the part before the colon. */
function lineName(name?: string, nameShort?: string): string {
  if (name && !name.includes(':')) return name;
  return nameShort || name?.split(':')[0].trim() || '';
}

const seconds = (d?: string) => (d ? Math.round(Number.parseFloat(d)) || 0 : 0);

function toStep(s: RawStep): RouteStep {
  const t = s.transitDetails;
  if (s.travelMode === 'TRANSIT' && t) {
    const line = t.transitLine;
    return {
      kind: 'transit',
      line: lineName(line?.name, line?.nameShort),
      color: line?.color ?? null,
      vehicle: line?.vehicle?.name?.text ?? '',
      headsign: t.headsign ?? null,
      from: t.stopDetails?.departureStop?.name ?? '',
      to: t.stopDetails?.arrivalStop?.name ?? '',
      stops: t.stopCount ?? null,
      departure: t.localizedValues?.departureTime?.time?.text ?? null,
      arrival: t.localizedValues?.arrivalTime?.time?.text ?? null,
      durationS: seconds(s.staticDuration),
    };
  }
  return {
    kind: s.travelMode === 'DRIVE' ? 'drive' : 'walk',
    text: s.navigationInstruction?.instructions ?? '',
    distanceM: s.distanceMeters ?? 0,
    durationS: seconds(s.staticDuration),
  };
}

function fareText(r: RawRoute): string | null {
  if (r.localizedValues?.transitFare?.text) return r.localizedValues.transitFare.text;
  const f = r.travelAdvisory?.transitFare;
  if (!f?.currencyCode) return null;
  return `${f.currencyCode} ${(Number(f.units ?? 0) + (f.nanos ?? 0) / 1e9).toFixed(2)}`;
}

/** Google's first route as the screen shows it, or null when there is none for this mode. */
export function toRoute(raw: { routes?: RawRoute[] }, mode: RouteMode): RouteView | null {
  const r = raw.routes?.[0];
  if (!r) return null;
  const steps: RouteStep[] = [];
  for (const s of (r.legs ?? []).flatMap((l) => l.steps ?? []).map(toStep)) {
    const prev = steps.at(-1);
    // In a transit route, consecutive walking instructions are one walking leg between vehicles.
    if (mode === 'transit' && s.kind === 'walk' && prev?.kind === 'walk') {
      steps[steps.length - 1] = { ...prev, distanceM: prev.distanceM + s.distanceM, durationS: prev.durationS + s.durationS };
    } else {
      steps.push(s);
    }
  }
  const transit = steps.filter((s) => s.kind === 'transit');
  return {
    mode,
    distanceM: r.distanceMeters ?? 0,
    durationS: seconds(r.duration),
    polyline: r.polyline?.encodedPolyline ?? '',
    fare: mode === 'transit' ? fareText(r) : null,
    departure: transit[0]?.departure ?? null,
    arrival: transit.at(-1)?.arrival ?? null,
    steps,
  };
}

/**
 * Routes API from MoMo's to a place. Basic (non-traffic-aware) routing keeps
 * to the larger free tier; only transit takes a future departure time (driving
 * needs traffic-aware routing for that).
 */
export async function routeFromHotel(
  hotelPlaceId: string,
  placeId: string,
  mode: RouteMode,
  lang: string,
  departure?: Date,
): Promise<RouteView | null> {
  const raw = await computeRoute({
    origin: { placeId: hotelPlaceId },
    destination: { placeId },
    travelMode: TRAVEL_MODE[mode],
    ...(mode === 'transit' && departure ? { departureTime: departure.toISOString() } : {}),
    languageCode: lang,
    regionCode: 'MY',
    units: 'METRIC',
  });
  return toRoute(raw, mode);
}
