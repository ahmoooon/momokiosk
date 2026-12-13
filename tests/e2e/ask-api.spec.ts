import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';

// Gemini and Google Maps are never called: the test server runs with AI_FAKE=1 and MAPS_FAKE=1.
test.beforeAll(async ({ request }) => {
  expect(await (await request.get('/api/ai/health')).json(), 'Gemini must be faked in tests').toEqual({ fake: true });
  expect(await (await request.get('/api/maps/health')).json(), 'maps must be faked in tests').toEqual({ fake: true });
});

type Body = { question: string; history?: unknown[]; lang?: string };
const ask = (request: APIRequestContext, body: Body, device: string | null = randomUUID()) =>
  request.post('/api/ai/ask', { headers: device ? { 'x-kiosk-device': device } : {}, data: { history: [], lang: 'en', ...body } });

test('the five test questions get cards, a route or a request draft', async ({ request }) => {
  const mamak = await (await ask(request, { question: 'Where is the nearest mamak open now?' })).json();
  expect(mamak.reply).toContain('open now');
  expect(mamak.places.map((p: { id: string }) => p.id)).toEqual(['fake-food-1', 'fake-food-3', 'fake-noroute']);
  expect(mamak.checkedAt).toEqual(expect.any(String));

  const prada = await (await ask(request, { question: 'Which malls have Prada?' })).json();
  expect(prada.places.map((p: { address: string }) => p.address).join(' ')).toContain('Pavilion');
  expect(prada.places[0].mapsUrl).toMatch(/^https:\/\/maps\.google\.com\//);

  const klia = await (await ask(request, { question: 'How do I get to KLIA at 5 am?' })).json();
  expect(klia.route).toMatchObject({ placeId: 'ChIJw_aELYe_zTERW_kdoxnF2zE', mode: 'transit', placeName: 'KLIA Terminal 1' });
  expect(klia.places).toEqual([]);

  const towels = await (await ask(request, { question: 'Can I get two towels?' })).json();
  expect(towels.request).toEqual({ category: 'towels', quantity: 2, notes: null });

  const chicken = await (await ask(request, { question: 'Where is the nearest chicken rice restaurant?' })).json();
  expect(chicken.places[0].name).toBe('Chicken Rice Shop Chow Kit');
});

test('a place Gemini names that no tool returned is never shown', async ({ request }) => {
  const res = await (await ask(request, { question: 'e2e-unknown-id' })).json();
  expect(res.places.map((p: { id: string }) => p.id)).toEqual(['fake-mall-2']);
});

test('quota on every model answers ai_busy', async ({ request }) => {
  const res = await ask(request, { question: 'e2e-busy' });
  expect(res.status()).toBe(503);
  expect(await res.json()).toEqual({ error: 'ai_busy' });
});

test('bad input is refused before Gemini is asked', async ({ request }) => {
  expect((await ask(request, { question: '' })).status()).toBe(400);
  expect((await ask(request, { question: 'a'.repeat(301) })).status()).toBe(400);
  expect((await ask(request, { question: 'hi', lang: 'xx' })).status()).toBe(400);
  const seven = Array.from({ length: 7 }, () => ({ role: 'user', text: 'x' }));
  expect((await ask(request, { question: 'hi', history: seven })).status()).toBe(400);
  expect((await ask(request, { question: 'hi' }, null)).status()).toBe(400);
});

test('each kiosk may ask 10 questions a minute', async ({ request }) => {
  const device = randomUUID();
  for (let i = 0; i < 10; i++) expect((await ask(request, { question: 'e2e-unknown-id' }, device)).status(), `question ${i + 1}`).toBe(200);
  const over = await ask(request, { question: 'e2e-unknown-id' }, device);
  expect(over.status()).toBe(429);
  expect((await over.json()).error).toBe('rate_limited');
});
