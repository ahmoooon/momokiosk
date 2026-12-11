import { expect, test } from '@playwright/test';

test('keep-alive requires the cron bearer secret', async ({ request }) => {
  expect((await request.get('/api/cron/keepalive')).status()).toBe(401);
  expect((await request.get('/api/cron/keepalive', { headers: { authorization: 'Bearer wrong' } })).status()).toBe(401);
  const ok = await request.get('/api/cron/keepalive', { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect(ok.status()).toBe(200);
  expect(await ok.json()).toEqual({ ok: true });
});
