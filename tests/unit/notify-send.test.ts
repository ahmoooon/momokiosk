import { describe, expect, it } from 'vitest';
import type { LogRow } from '../../lib/db/notify.ts';
import { notifyStay, type NotifyDeps } from '../../lib/notify/send.ts';

function deps(over: Partial<NotifyDeps> = {}) {
  const logs: LogRow[] = [];
  const dropped: string[] = [];
  const sentTexts: string[] = [];
  const d: NotifyDeps = {
    channels: async () => ({
      telegram: [
        { id: 'tg-1', chatId: 1, locale: 'en' },
        { id: 'tg-2', chatId: 2, locale: 'ja' },
      ],
      push: [{ id: 'p-1', endpoint: 'https://push.example/1', p256dh: 'k', auth: 'a', locale: 'ms' }],
      email: [{ address: 'guest@example.test', locale: 'en' }],
    }),
    telegram: async (_chat, text) => (sentTexts.push(text), { result: 'sent' }),
    push: async (_s, p) => (sentTexts.push(p.body), { result: 'sent' }),
    email: async (_to, m) => (sentTexts.push(`${m.subject}|${m.text}`), { result: 'sent' }),
    dropTelegram: async (id) => void dropped.push(id),
    dropPush: async (id) => void dropped.push(id),
    log: async (row) => void logs.push(row),
    roomUrl: async () => 'https://example.test/room/abc',
    ...over,
  };
  return { d, logs, dropped, sentTexts };
}

const build: Parameters<typeof notifyStay>[2] = (t) => ({ text: t('notify.pushOn', { room: '204' }) });

describe('notifyStay', () => {
  it('sends to every channel in each one’s language and logs each send', async () => {
    const { d, logs, sentTexts } = deps();
    await notifyStay('r1', 'test', build, d);
    expect(logs.map((l) => `${l.channel}:${l.status}`).sort()).toEqual(['email:sent', 'push:sent', 'telegram:sent', 'telegram:sent']);
    expect(sentTexts).toContain('Notifications are on for room 204.');
    expect(sentTexts.some((s) => s.includes('204') && s.includes('号室'))).toBe(true);
    expect(sentTexts.some((s) => s.includes('bilik 204'))).toBe(true);
  });

  it('removes a chat that blocked the bot and a push subscription that is gone, without retrying', async () => {
    let calls = 0;
    const { d, logs, dropped } = deps({
      telegram: async (chat) => (calls++, chat === 1 ? { result: 'blocked', error: '403 Forbidden' } : { result: 'sent' }),
      push: async () => ({ result: 'gone', error: '410' }),
    });
    await notifyStay('r1', 'test', build, d);
    expect(calls).toBe(2);
    expect(dropped.sort()).toEqual(['p-1', 'tg-1']);
    expect(logs.find((l) => l.status === 'blocked')?.error).toBe('403 Forbidden');
  });

  it('one channel failing does not stop the others, and nothing throws', async () => {
    const { d, logs } = deps({ telegram: async (chat) => { if (chat === 1) throw new Error('boom'); return { result: 'sent' }; } });
    await expect(notifyStay('r1', 'test', build, d)).resolves.toBeUndefined();
    expect(logs.map((l) => l.channel).sort()).toEqual(['email', 'push', 'telegram']);
  });

  it('a database failure is swallowed', async () => {
    const { d } = deps({ channels: async () => { throw new Error('db down'); } });
    await expect(notifyStay('r1', 'test', build, d)).resolves.toBeUndefined();
  });

  it('an email carries the title as subject and ends with the room page link', async () => {
    const { d, sentTexts } = deps();
    await notifyStay('r1', 'test', build, d);
    expect(sentTexts).toContain("MoMo's|Notifications are on for room 204.\n\nhttps://example.test/room/abc");
  });
});
