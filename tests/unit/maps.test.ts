import { describe, expect, it } from 'vitest';
import nearby from '../fixtures/maps/nearby.json' with { type: 'json' };
import routeTransit from '../fixtures/maps/route-transit.json' with { type: 'json' };
import routeWalk from '../fixtures/maps/route-walk.json' with { type: 'json' };
import text from '../fixtures/maps/text.json' with { type: 'json' };
import { FOOD_RADIUS_M, searchRequest } from '../../lib/maps/categories.ts';
import { pickResults } from '../../lib/maps/search.ts';
import { directionsUrl, mapsSearchUrl } from '../../lib/maps/directions-url.ts';
import { hotelFrom } from '../../lib/maps/hotel.ts';
import { haversineM, todayHours, toPlaceCard } from '../../lib/maps/place-card.ts';
import { decodePolyline } from '../../lib/maps/polyline.ts';
import { toRoute } from '../../lib/maps/route.ts';
import type { RawPlace } from '../../lib/maps/types.ts';
import { klLocalToIso } from '../../lib/time.ts';

const H = hotelFrom({ HOTEL_PLACE_ID: 'ChIJD28Z7k9JzDERoNpbPCQ3Iwo', HOTEL_LAT: '3.1604674', HOTEL_LNG: '101.6969144' });
const NOW = new Date(klLocalToIso('2026-12-16T09:00')); // a Wednesday in KL
const T = text as Record<string, RawPlace[]>;
const N = nearby as Record<string, RawPlace[]>;

describe('hotelFrom', () => {
  it('names the missing variables only', () => {
    expect(() => hotelFrom({ HOTEL_LAT: '3' })).toThrow('Missing environment variables: HOTEL_PLACE_ID, HOTEL_LNG');
  });
  it('rejects coordinates that are not numbers', () => {
    expect(() => hotelFrom({ HOTEL_PLACE_ID: 'x', HOTEL_LAT: 'north', HOTEL_LNG: '1' })).toThrow('must be numbers');
  });
});

describe('searchRequest', () => {
  it('maps a chip to Nearby Search around the hotel, nearest first, 10 results', () => {
    const r = searchRequest({ cat: 'malls', openNow: false, lang: 'en' }, H);
    expect(r.kind).toBe('nearby');
    expect(r.body).toMatchObject({
      includedTypes: ['shopping_mall'],
      maxResultCount: 10,
      rankPreference: 'DISTANCE',
      languageCode: 'en',
      locationRestriction: { circle: { center: { latitude: H.lat, longitude: H.lng }, radius: 5000 } },
    });
  });
  it('searches airports within 60 km and transit across station types', () => {
    expect(searchRequest({ cat: 'airports', openNow: false, lang: 'en' }, H).body).toMatchObject({
      includedTypes: ['airport'],
      locationRestriction: { circle: { radius: 60000 } },
    });
    expect(searchRequest({ cat: 'transit', openNow: false, lang: 'en' }, H).body).toMatchObject({
      includedTypes: ['subway_station', 'train_station', 'light_rail_station', 'bus_station'],
    });
  });
  it('uses Text Search "mamak" for local food, within 3 km of the hotel (docs/decisions.md), with open now', () => {
    expect(FOOD_RADIUS_M).toBe(3000);
    const r = searchRequest({ cat: 'food', openNow: true, lang: 'en' }, H);
    expect(r.kind).toBe('text');
    expect(r.body).toMatchObject({ textQuery: 'mamak', openNow: true, pageSize: 10, locationBias: { circle: { radius: 3000 } } });
    expect(r.maxDistanceM).toBe(3000);
  });
  it('uses Text Search for typed text, which wins over a chip, with no distance cut-off', () => {
    const r = searchRequest({ cat: 'malls', q: '  nasi lemak  ', openNow: false, lang: 'en' }, H);
    expect(r).toMatchObject({ kind: 'text', body: { textQuery: 'nasi lemak' }, maxDistanceM: null });
    expect(r.body).toMatchObject({ locationBias: { circle: { radius: 5000 } } });
    expect(r.body).not.toHaveProperty('openNow');
  });
});

describe('pickResults', () => {
  const card = (id: string, distanceM: number, openNow: boolean | null = true) =>
    ({ ...toPlaceCard(T.mamak[0], H, NOW), id, distanceM, openNow });
  it('drops places beyond the cut-off and sorts nearest first', () => {
    const out = pickResults([card('far', 3001), card('b', 2999), card('a', 100)], { openNow: false, maxDistanceM: 3000 });
    expect(out.map((p) => p.id)).toEqual(['a', 'b']);
  });
  it('keeps far places when there is no cut-off, and filters open now', () => {
    const out = pickResults([card('far', 9000), card('shut', 50, false)], { openNow: true, maxDistanceM: null });
    expect(out.map((p) => p.id)).toEqual(['far']);
  });
});

describe('toPlaceCard', () => {
  it('maps a full place, with distance from the hotel and today’s hours', () => {
    const card = toPlaceCard(T.mamak[0], H, NOW);
    expect(card).toMatchObject({
      id: 'fake-food-1',
      name: 'Restoran Kudu Bin Abdul',
      category: 'Malaysian restaurant',
      openNow: true,
      todayHours: 'Open 24 hours',
      rating: 4.3,
      ratingCount: 812,
      photo: { name: 'places/fake-food-1/photos/fake-photo-1', attribution: 'A Google user' },
    });
    expect(card.distanceM).toBeGreaterThan(150);
    expect(card.distanceM).toBeLessThan(250);
  });
  it('keeps a bare place honest: no photo, hours, rating or open state', () => {
    expect(toPlaceCard(T['e2e-bare'][0], H, NOW)).toMatchObject({
      photo: null,
      todayHours: null,
      rating: null,
      ratingCount: null,
      openNow: null,
    });
  });
});

describe('todayHours', () => {
  const place = { id: 'x', currentOpeningHours: { weekdayDescriptions: ['Monday: A', 'Tuesday: B', 'Wednesday: C', 'Thursday: D', 'Friday: E', 'Saturday: F', 'Sunday: G'] } };
  it('picks today in Kuala Lumpur (Google lists Monday first)', () => {
    expect(todayHours(place, NOW)).toBe('C');
    expect(todayHours(place, new Date(klLocalToIso('2026-12-20T23:30')))).toBe('G'); // Sunday
  });
  it('is null without hours', () => expect(todayHours({ id: 'x' }, NOW)).toBeNull());
});

describe('haversineM', () => {
  it('measures MoMo’s to KLIA T1 at about 45 km', () => {
    const d = haversineM(H, { lat: 2.75427, lng: 101.70466 });
    expect(d).toBeGreaterThan(44_500);
    expect(d).toBeLessThan(46_500);
  });
});

describe('toRoute', () => {
  it('lists transit lines, stops and the final walk, with the fare', () => {
    const r = toRoute(routeTransit, 'transit')!;
    expect(r).toMatchObject({ mode: 'transit', distanceM: 63290, durationS: 4322, fare: 'RM57.20', departure: '10:05', arrival: '10:58' });
    const transit = r.steps.filter((s) => s.kind === 'transit');
    expect(transit.map((s) => s.line)).toEqual(['KL Monorail', 'KLIA Ekspres']);
    expect(transit[0]).toMatchObject({ from: 'Chow Kit', to: 'KL Sentral', stops: 9, headsign: 'KL Sentral', color: '#7cb342', vehicle: 'Monorail' });
    expect(r.steps.at(-1)).toMatchObject({ kind: 'walk' });
  });
  it('keeps a walking route turn by turn, with no fare', () => {
    const r = toRoute(routeWalk, 'walk')!;
    expect(r.steps.map((s) => s.kind === 'walk' && s.text)).toEqual([
      'Head south on Jalan Tuanku Abdul Rahman',
      'Turn left; the destination is on the right',
    ]);
    expect(r.fare).toBeNull();
  });
  it('joins consecutive walking steps between vehicles into one walking leg', () => {
    const walk = (m: number, text: string) => ({ travelMode: 'WALK', distanceMeters: m, staticDuration: `${m}s`, navigationInstruction: { instructions: text } });
    const r = toRoute({ routes: [{ legs: [{ steps: [walk(100, 'Walk to Chow Kit'), walk(50, 'Turn right')] }] }] }, 'transit')!;
    expect(r.steps).toEqual([{ kind: 'walk', text: 'Walk to Chow Kit', distanceM: 150, durationS: 150 }]);
  });
  it('is null when Google has no route', () => expect(toRoute({}, 'walk')).toBeNull());
  it('prefers the short line name when Google’s full name is a timetable label', () => {
    const ride = (name: string, nameShort?: string) => ({
      routes: [{ legs: [{ steps: [{ travelMode: 'TRANSIT', transitDetails: { transitLine: { name, nameShort } } }] }] }],
    });
    const line = (raw: object) => (toRoute(raw, 'transit')!.steps[0] as { line: string }).line;
    expect(line(ride('KLIA Ekspres 37: Kuala Lumpur - Kuala Lumpur', 'KLIA Ekspres 37'))).toBe('KLIA Ekspres 37');
    expect(line(ride('KL Monorail Line', 'MRL'))).toBe('KL Monorail Line');
    expect(line(ride('Route 302: KL Sentral - Chow Kit'))).toBe('Route 302');
  });
});

describe('directionsUrl', () => {
  it('opens Google Maps directions from MoMo’s to the place, by mode', () => {
    const url = new URL(directionsUrl({ origin: H, place: { id: 'ChIJabc', name: 'Suria KLCC' }, mode: 'transit' }));
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: '1',
      origin: '3.1604674,101.6969144',
      origin_place_id: 'ChIJD28Z7k9JzDERoNpbPCQ3Iwo',
      destination: 'Suria KLCC',
      destination_place_id: 'ChIJabc',
      travelmode: 'transit',
    });
    expect(directionsUrl({ origin: H, place: { id: 'a', name: 'b' }, mode: 'walk' })).toContain('travelmode=walking');
    expect(directionsUrl({ origin: H, place: { id: 'a', name: 'b' }, mode: 'drive' })).toContain('travelmode=driving');
  });
  it('builds a Maps search link for the unavailable state', () => {
    expect(mapsSearchUrl('nasi lemak')).toBe('https://www.google.com/maps/search/?api=1&query=nasi+lemak');
  });
});

describe('decodePolyline', () => {
  it('decodes Google’s documented example', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });
});

it('fixtures stay in Google’s shape', () => {
  expect(N.shopping_mall.length).toBeGreaterThan(1);
});
