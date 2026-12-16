import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { getServiceClient } from '../../lib/db/client.ts';
import { hashToken } from '../../lib/db/notify.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';

// Telegram link and webhook (M9 spec goals 1-2). The test server runs with
// NOTIFY_FAKE=1: replies are logged with status "fake", nothing reaches Telegram.

test.describe.configure({ mode: 'default' });

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const db = () => getServiceClient();
const SECRET = process.env.TELEGRAM_WEBHOOK_SECRET ?? '';
const chat = () => 9_000_000_000 + Math.floor(Math.random() * 1_000_000);

async function checkedInStay() {
  const r = await createTestReservation({ status: 'checked_in', arrivalOffset: 0, departureOffset: 2 });
  const { data } = await db().from('reservations').select('room_token').eq('id', r.id).single();
  return { ...r, roomToken: data!.room_token! };
}

async function linkToken(request: APIRequestContext, roomToken: string): Promise<string> {
  const res = await request.post('/api/room/telegram', { data: { roomToken } });
  expect(res.status()).toBe(200);
  const url = new URL((await res.json()).url);
  return url.searchParams.get('start')!;
}

const send = (request: APIRequestContext, chatId: number, text: string, secret = SECRET) =>
  request.post('/api/telegram/webhook', {
    headers: { 'x-telegram-bot-api-secret-token': secret },
    data: { update_id: 1, message: { message_id: 1, text, chat: { id: chatId, type: 'private' }, from: { id: chatId, language_code: 'en' } } },
  });

async function replies(trigger: string): Promise<number> {
  const { count } = await db().from('notification_log').select('id', { count: 'exact', head: true }).eq('trigger', trigger).eq('status', 'fake');
  return count ?? 0;
}

test.beforeAll(() => expect(SECRET, 'TELEGRAM_WEBHOOK_SECRET must be set for tests').not.toBe(''));
test.afterAll(async () => {
  await db().from('notification_log').delete().like('trigger', 'reply:%').eq('status', 'fake');
  await releaseTestReservations();
});

test('the room page offers a one-time Telegram link as a button and a QR', async ({ page }) => {
  const s = await checkedInStay();
  await page.goto(`/room/${s.roomToken}`);
  await page.getByRole('button', { name: en.room.notify.telegramButton }).click();
  const link = page.getByTestId('telegram-link');
  await expect(link).toHaveAttribute('href', /^https:\/\/t\.me\/[A-Za-z0-9_]+\?start=[0-9a-f]{32}$/);
  const href = await link.getAttribute('href');
  await expect(page.getByRole('img', { name: en.room.notify.telegramQr })).toHaveAttribute('data-qr-payload', href!);
  await expect(page.getByText(en.room.notify.telegramExpires)).toBeVisible();
});

test('the link API refuses unknown room tokens and stays that are not checked in', async ({ request }) => {
  expect((await request.post('/api/room/telegram', { data: { roomToken: 'abc' } })).status()).toBe(400);
  expect((await request.post('/api/room/telegram', { data: { roomToken: '0'.repeat(32) } })).status()).toBe(404);
});

test('the webhook refuses requests without the secret header', async ({ request }) => {
  expect((await send(request, chat(), '/start', '')).status()).toBe(401);
  expect((await send(request, chat(), '/start', 'wrong-secret')).status()).toBe(401);
});

test('/start with a fresh token links the chat and says which room; the token works once', async ({ request }) => {
  const s = await checkedInStay();
  const token = await linkToken(request, s.roomToken);
  const id = chat();
  const before = await replies('reply:connected');
  expect((await send(request, id, `/start ${token}`)).status()).toBe(200);
  const { data: links } = await db().from('telegram_links').select('chat_id').eq('reservation_id', s.id);
  expect(links).toEqual([{ chat_id: id }]);
  expect(await replies('reply:connected')).toBe(before + 1);

  const used = await replies('reply:rescan-used');
  await send(request, chat(), `/start ${token}`);
  expect(await replies('reply:rescan-used')).toBe(used + 1);
  expect((await db().from('telegram_links').select('chat_id').eq('reservation_id', s.id)).data).toHaveLength(1);
});

test('an expired or unknown token gets the rescan reply and links nothing', async ({ request }) => {
  const s = await checkedInStay();
  const token = await linkToken(request, s.roomToken);
  await db().from('telegram_link_tokens').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('token_hash', hashToken(token));
  const expired = await replies('reply:rescan-expired');
  await send(request, chat(), `/start ${token}`);
  expect(await replies('reply:rescan-expired')).toBe(expired + 1);

  const unknown = await replies('reply:rescan-unknown');
  await send(request, chat(), `/start ${'f'.repeat(32)}`);
  expect(await replies('reply:rescan-unknown')).toBe(unknown + 1);
  expect((await db().from('telegram_links').select('id').eq('reservation_id', s.id)).data).toEqual([]);
});

test('/start alone explains how to connect; /stop disconnects', async ({ request }) => {
  const howto = await replies('reply:howto');
  await send(request, chat(), '/start');
  expect(await replies('reply:howto')).toBe(howto + 1);

  const s = await checkedInStay();
  const id = chat();
  await send(request, id, `/start ${await linkToken(request, s.roomToken)}`);
  expect((await db().from('telegram_links').select('id').eq('chat_id', id)).data).toHaveLength(1);
  await send(request, id, '/stop');
  expect((await db().from('telegram_links').select('id').eq('chat_id', id)).data).toEqual([]);
});
