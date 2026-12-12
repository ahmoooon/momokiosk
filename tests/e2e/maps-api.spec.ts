import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';

// Google is never called: the test server runs with MAPS_FAKE=1 (playwright.config.ts).
test.beforeAll(async ({ request }) => {
  expect(await (await request.get('/api/maps/health')).json(), 'maps must be faked in tests').toEqual({ fake: true });
});

const get = (request: APIRequestContext, path: string, device: string | null = randomUUID()) =>
  request.get(path, { headers: device ? { 'x-kiosk-device': device } : {}, maxRedirects: 0 });

test('search: local food returns at most 10 cards, nearest first', async ({ request }) => {
  const res = await get(request, '/api/maps/search?cat=food&lang=en');
  expect(res.status()).toBe(200);
  const { places } = await res.json();
  expect(places.length).toBeGreaterThan(1);
  expect(places.length).toBeLessThanOrEqual(10);
  const d = places.map((p: { distanceM: number }) => p.distanceM);
  expect(d).toEqual([...d].sort((a, b) => a - b));
  expect(places[0]).toMatchObject({ id: expect.any(String), name: expect.any(String), address: expect.any(String) });
});

test('search: open now drops closed places, for chips and nearby types alike', async ({ request }) => {
  const all = (await (await get(request, '/api/maps/search?cat=food&lang=en')).json()).places;
  const open = (await (await get(request, '/api/maps/search?cat=food&openNow=1&lang=en')).json()).places;
  expect(open.length).toBeLessThan(all.length);
  expect(open.every((p: { openNow: boolean }) => p.openNow === true)).toBe(true);
  const malls = (await (await get(request, '/api/maps/search?cat=malls&openNow=1&lang=en')).json()).places;
  expect(malls.every((p: { openNow: boolean }) => p.openNow === true)).toBe(true);
});

test('search: no results, and quota trouble as maps_unavailable', async ({ request }) => {
  expect(await (await get(request, '/api/maps/search?q=e2e-none&lang=en')).json()).toEqual({ places: [] });
  const quota = await get(request, '/api/maps/search?q=e2e-quota&lang=en');
  expect(quota.status()).toBe(503);
  expect(await quota.json()).toEqual({ error: 'maps_unavailable' });
});

test('bad input is refused before Google is asked', async ({ request }) => {
  for (const path of [
    '/api/maps/search?cat=bogus',
    `/api/maps/search?q=${'a'.repeat(200)}`,
    '/api/maps/place?id=../../etc',
    '/api/maps/route?placeId=fake-food-1&mode=bicycle',
    '/api/maps/route?placeId=<x>&mode=walk',
    '/api/maps/photo?name=https://evil.example/x',
  ]) {
    const res = await get(request, path);
    expect(res.status(), path).toBe(400);
  }
  expect((await get(request, '/api/maps/search?cat=food', null)).status()).toBe(400);
});

test('place and route: transit names the lines; a place without a route says so', async ({ request }) => {
  const place = await (await get(request, '/api/maps/place?id=fake-food-1&lang=en')).json();
  expect(place.place).toMatchObject({ id: 'fake-food-1', name: 'Restoran Kudu Bin Abdul' });
  const { route } = await (await get(request, '/api/maps/route?placeId=fake-food-1&mode=transit&lang=en')).json();
  expect(route.steps.filter((s: { kind: string }) => s.kind === 'transit').map((s: { line: string }) => s.line)).toContain('KLIA Ekspres');
  expect(await (await get(request, '/api/maps/route?placeId=fake-noroute&mode=walk&lang=en')).json()).toEqual({ route: null });
});

test('photo redirects to the image, so the key never reaches the browser', async ({ request }) => {
  const res = await get(request, '/api/maps/photo?name=places/fake-food-1/photos/fake-photo-1', null);
  expect(res.status()).toBe(302);
  expect(res.headers().location).toContain('/photos/');
});

test('each kiosk gets 60 maps calls a minute, then a short wait', async ({ request }) => {
  const device = randomUUID();
  for (let i = 0; i < 60; i++) expect((await get(request, '/api/maps/search?cat=malls', device)).status(), `call ${i + 1}`).toBe(200);
  const over = await get(request, '/api/maps/search?cat=malls', device);
  expect(over.status()).toBe(429);
  const body = await over.json();
  expect(body.error).toBe('rate_limited');
  expect(body.retryAfterSec).toBeGreaterThan(0);
  expect(body.retryAfterSec).toBeLessThanOrEqual(60);
  // Another kiosk is not affected.
  expect((await get(request, '/api/maps/search?cat=malls')).status()).toBe(200);
});
