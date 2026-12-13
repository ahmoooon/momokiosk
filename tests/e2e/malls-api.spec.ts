import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { removeTestMallDirectories, seedTestMallDirectory, TEST_MALL_ID } from './helpers/db.ts';

// Google and the mall websites are never called: MAPS_FAKE=1 answers from tests/fixtures.
test.beforeAll(async ({ request }) => {
  expect(await (await request.get('/api/maps/health')).json(), 'maps must be faked in tests').toEqual({ fake: true });
  await seedTestMallDirectory();
});
test.afterAll(removeTestMallDirectories);

const get = (request: APIRequestContext, path: string, device: string | null = randomUUID()) =>
  request.get(path, { headers: device ? { 'x-kiosk-device': device } : {} });

type Hit = { placeId: string | null; name: string; google: string | null; directory: { name: string; lot: string | null; importedAt: string } | null };
type Group = { mall: { id: string; name: string; hasDirectory: boolean }; stores: Hit[] };

test('mall list: within 20 km, nearest first, marked when we hold the directory, with a next page', async ({ request }) => {
  const res = await get(request, '/api/malls/list?lang=en');
  expect(res.status()).toBe(200);
  const { malls, nextPageToken } = await res.json();
  expect(malls).toHaveLength(19);
  expect(malls.map((m: { id: string }) => m.id)).not.toContain('e2e-mall-far');
  expect(malls.every((m: { distanceM: number }) => m.distanceM <= 20_000)).toBe(true);
  const d = malls.map((m: { distanceM: number }) => m.distanceM);
  expect(d).toEqual([...d].sort((a: number, b: number) => a - b));
  expect(malls.find((m: { id: string }) => m.id === TEST_MALL_ID).directory).toMatchObject({ storeCount: 4 });
  expect(malls.find((m: { id: string }) => m.id === 'e2e-mall-trx').directory).toBeNull();
  expect(nextPageToken).toBe('e2e-page-2');

  const page2 = await (await get(request, '/api/malls/list?lang=en&pageToken=e2e-page-2')).json();
  expect(page2.malls).toHaveLength(4); // the client drops the one it already has
  expect(page2.nextPageToken).toBeNull();
});

test('brand across malls: grouped by mall, both sources labelled, stores in no mall apart', async ({ request }) => {
  const res = await get(request, '/api/malls/brand?q=prada&lang=en');
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.google).toBe('ok');
  const pav = body.groups.find((g: Group) => g.mall.id === TEST_MALL_ID);
  expect(pav.mall).toMatchObject({ name: 'Pavilion Kuala Lumpur', hasDirectory: true });
  expect(pav.stores[0]).toMatchObject({
    placeId: 'e2e-store-prada-pav',
    google: 'inside',
    directory: { name: 'Prada', lot: 'Lot 2.22.00 & 3.24.00, Level 2 & 3, Couture Pavilion' },
  });
  // The KLCC fixture mall isn't in our directories: its name comes from a details lookup.
  expect(body.groups.find((g: Group) => g.mall.id === 'e2e-mall-klcc').mall).toMatchObject({ name: 'Suria KLCC', hasDirectory: false });
  expect(body.outside.map((s: Hit) => s.name)).toEqual(['Prada Outlet Street']);
  expect(JSON.stringify(body)).not.toContain('Pradaxx');
});

test('brand in one mall: near stores labelled near, directory-only stores unconfirmed', async ({ request }) => {
  const prada = await (await get(request, `/api/malls/brand?q=prada&mall=${TEST_MALL_ID}&lang=en`)).json();
  expect(prada.groups).toHaveLength(1);
  expect(prada.groups[0].stores.map((s: Hit) => [s.name, s.google])).toEqual([
    ['Prada Malaysia Kuala Lumpur Pavilion', 'inside'],
    ['Prada Beauty Pavilion Kuala Lumpur', 'inside'],
    ['Prada Outlet Street', 'near'],
  ]);
  const miu = await (await get(request, `/api/malls/brand?q=miu%20miu&mall=${TEST_MALL_ID}&lang=en`)).json();
  expect(miu.groups[0].stores).toEqual([
    expect.objectContaining({ placeId: null, name: 'Miu Miu', google: null, directory: expect.objectContaining({ lot: 'Lot 2.10.00, Level 2, Couture Pavilion' }) }),
  ]);
});

test('Google unavailable: directory listings still answer', async ({ request }) => {
  const body = await (await get(request, '/api/malls/brand?q=e2e-quota%20boutique&lang=en')).json();
  expect(body.google).toBe('unavailable');
  expect(body.groups[0].stores[0]).toMatchObject({ name: 'E2E Quota Boutique', google: null });
});

test('mall page and store page', async ({ request }) => {
  const mall = await (await get(request, `/api/malls/place?id=${TEST_MALL_ID}&lang=en`)).json();
  expect(mall.mall).toMatchObject({ id: TEST_MALL_ID, name: 'Pavilion Kuala Lumpur', website: 'https://www.pavilion-kl.com/' });
  expect(mall.mall.photos).toHaveLength(5);
  // Each photo name is one the photo route serves (302 to the image).
  const photo = await request.get(`/api/maps/photo?name=${encodeURIComponent(mall.mall.photos[0].name)}&w=720`, { maxRedirects: 0 });
  expect(photo.status()).toBe(302);
  expect(mall.mall.weekHours).toHaveLength(7);
  expect(mall.road.distanceM).toBeGreaterThan(0);
  expect(mall.directory).toMatchObject({ sourceUrl: 'https://www.pavilion-kl.com/shop/', storeCount: 4 });

  const store = await (await get(request, `/api/malls/store?id=e2e-store-prada-pav&mall=${TEST_MALL_ID}&q=prada&lang=en`)).json();
  expect(store).toMatchObject({ google: 'inside', mall: { id: TEST_MALL_ID, name: 'Pavilion Kuala Lumpur' }, directory: { name: 'Prada' } });
  const near = await (await get(request, `/api/malls/store?id=e2e-store-prada-street&mall=${TEST_MALL_ID}&lang=en`)).json();
  expect(near).toMatchObject({ google: 'near', directory: null });
});

test('bad input is refused before Google is asked', async ({ request }) => {
  expect((await get(request, `/api/malls/brand?q=${'x'.repeat(61)}`)).status()).toBe(400);
  expect((await get(request, '/api/malls/brand?q=%20%20')).status()).toBe(400);
  expect((await get(request, '/api/malls/brand?q=prada', null)).status()).toBe(400);
  expect((await get(request, '/api/malls/place?id=bad id')).status()).toBe(400);
});
