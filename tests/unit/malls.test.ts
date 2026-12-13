import { describe, expect, it } from 'vitest';
import brand from '../fixtures/maps/brand.json' with { type: 'json' };
import type { DirectoryHit } from '../../lib/db/malls.ts';
import { buildBrandResult, NEAR_M } from '../../lib/malls/brand.ts';
import { MALL_RADIUS_M, mallListRequest, rectangleAround } from '../../lib/malls/list.ts';
import { hotelFrom } from '../../lib/maps/hotel.ts';
import type { RawPlace } from '../../lib/maps/types.ts';

const H = hotelFrom({ HOTEL_PLACE_ID: 'ChIJD28Z7k9JzDERoNpbPCQ3Iwo', HOTEL_LAT: '3.1604674', HOTEL_LNG: '101.6969144' });
const PRADA = (brand as Record<string, RawPlace[]>).prada;
const PAV = { lat: 3.1491, lng: 101.7129 };
const hit = (name: string, lot: string | null = null, placeId = 'e2e-mall-pavilion'): DirectoryHit => ({
  name,
  lot,
  category: null,
  detailUrl: null,
  placeId,
  mallName: 'Pavilion Kuala Lumpur',
  importedAt: '2026-12-13T17:10:28Z',
  sourceUrl: 'https://www.pavilion-kl.com/shop/',
});
const malls = new Map([
  ['e2e-mall-pavilion', { name: 'Pavilion Kuala Lumpur', location: PAV }],
  ['e2e-mall-trx', { name: 'The Exchange TRX', location: { lat: 3.1424, lng: 101.7168 } }],
  ['e2e-mall-klcc', { name: 'Suria KLCC', location: { lat: 3.1579, lng: 101.7123 } }],
]);
const base = {
  q: 'prada',
  places: PRADA,
  directory: [hit('Prada', 'Lot 2.22.00 & 3.24.00'), hit('Prada Beauty', 'Lot 3.01.01')],
  malls,
  directoryMallIds: new Set(['e2e-mall-pavilion']),
  hotel: H,
  google: 'ok' as const,
  nextPageToken: null,
};

describe('mall list request', () => {
  it('bounds a 20 km circle with a rectangle', () => {
    expect(MALL_RADIUS_M).toBe(20_000);
    const r = rectangleAround({ lat: 3.16, lng: 101.7 }, 20_000);
    expect(r.high.latitude - 3.16).toBeCloseTo(0.1797, 3);
    expect(3.16 - r.low.latitude).toBeCloseTo(0.1797, 3);
    expect(r.high.longitude - 101.7).toBeGreaterThan(0.1797);
  });
  it('asks Google for shopping malls by distance, 20 a page', () => {
    expect(mallListRequest({ openNow: false, lang: 'en' }, H)).toMatchObject({
      textQuery: 'shopping mall',
      includedType: 'shopping_mall',
      strictTypeFiltering: true,
      pageSize: 20,
      rankPreference: 'DISTANCE',
      regionCode: 'MY',
      languageCode: 'en',
    });
    const first = mallListRequest({ openNow: false, lang: 'en' }, H);
    expect(first).not.toHaveProperty('openNow');
    expect(first).not.toHaveProperty('pageToken');
    expect(mallListRequest({ openNow: true, lang: 'en', pageToken: 't2' }, H)).toMatchObject({ openNow: true, pageToken: 't2' });
  });
});

describe('buildBrandResult across malls', () => {
  const res = buildBrandResult(base);
  it('puts each store under the mall Google places it in, joined with its directory entry', () => {
    const pav = res.groups.find((g) => g.mall.id === 'e2e-mall-pavilion')!;
    expect(pav.mall).toMatchObject({ name: 'Pavilion Kuala Lumpur', hasDirectory: true });
    expect(pav.stores.map((s) => [s.name, s.google, s.directory?.name ?? null, s.directory?.lot ?? null])).toEqual([
      ['Prada Malaysia Kuala Lumpur Pavilion', 'inside', 'Prada', 'Lot 2.22.00 & 3.24.00'],
      ['Prada Beauty Pavilion Kuala Lumpur', 'inside', 'Prada Beauty', 'Lot 3.01.01'],
    ]);
    const trx = res.groups.find((g) => g.mall.id === 'e2e-mall-trx')!;
    expect(trx.mall.hasDirectory).toBe(false);
    expect(trx.stores).toHaveLength(1);
    expect(trx.stores[0]).toMatchObject({ google: 'inside', directory: null, placeId: 'e2e-store-prada-trx' });
  });
  it('orders malls nearest first', () => {
    expect(res.groups.map((g) => g.mall.id)).toEqual(['e2e-mall-klcc', 'e2e-mall-pavilion', 'e2e-mall-trx']);
  });
  it('lists stores in no mall as outside, without a "near" claim', () => {
    expect(res.outside.map((s) => [s.name, s.google])).toEqual([['Prada Outlet Street', null]]);
  });
  it("drops Google's fuzzy matches", () => {
    expect(JSON.stringify(res)).not.toContain('Pradaxx');
  });
});

describe('buildBrandResult in one mall', () => {
  const one = buildBrandResult({ ...base, mallId: 'e2e-mall-pavilion', mallLocation: PAV });
  it('keeps only that mall, and calls a store within 300 m but not inside it "near"', () => {
    expect(NEAR_M).toBe(300);
    expect(one.groups).toHaveLength(1);
    expect(one.groups[0].stores.map((s) => [s.name, s.google])).toEqual([
      ['Prada Malaysia Kuala Lumpur Pavilion', 'inside'],
      ['Prada Beauty Pavilion Kuala Lumpur', 'inside'],
      ['Prada Outlet Street', 'near'],
    ]);
    expect(one.outside).toEqual([]);
  });
});

describe('directory-only and Google-unavailable results', () => {
  it('shows a directory entry Google has no store for as unconfirmed', () => {
    const r = buildBrandResult({ ...base, q: 'miu miu', places: [], directory: [hit('Miu Miu', 'Lot 2.10.00')] });
    expect(r.groups).toHaveLength(1);
    expect(r.groups[0].stores[0]).toMatchObject({ placeId: null, google: null, name: 'Miu Miu', directory: { name: 'Miu Miu', lot: 'Lot 2.10.00' } });
  });
  it('still lists directory entries when Google is unavailable, naming the mall from the directory', () => {
    const r = buildBrandResult({ ...base, places: [], malls: new Map(), google: 'unavailable' });
    expect(r.google).toBe('unavailable');
    expect(r.groups[0].mall).toMatchObject({ id: 'e2e-mall-pavilion', name: 'Pavilion Kuala Lumpur', distanceM: null });
    expect(r.groups[0].stores.map((s) => s.name)).toEqual(['Prada', 'Prada Beauty']);
  });
  it('keeps the same brand in two malls apart, each directory entry joining once', () => {
    const twoPlaces = [PRADA[0], { ...PRADA[0], id: 'e2e-store-prada-pav-2', displayName: { text: 'Prada Pavilion Annex' } }];
    const r = buildBrandResult({ ...base, places: twoPlaces, directory: [hit('Prada')] });
    const stores = r.groups[0].stores;
    expect(stores.map((s) => s.directory?.name ?? null)).toEqual(['Prada', null]);
  });
});
