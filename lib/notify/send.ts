import { serverEnv } from '../env.ts';
import { channelsFor, deletePushSubscription, deleteTelegramLink, logNotification, type Channels, type LogRow } from '../db/notify.ts';
import { emailEnabled, sendEmail } from './email.ts';
import { translatorFor, type NotifyT } from './messages.ts';
import { sendPush } from './push.ts';
import { sendTelegram, type SendResult } from './telegram.ts';

export type Message = { text: string };
export type Build = (t: NotifyT, ctx: { locale: string; roomUrl: string }) => Message;

export type NotifyDeps = {
  channels(reservationId: string): Promise<Channels>;
  telegram(chatId: number, text: string): Promise<{ result: SendResult; error?: string }>;
  push(sub: Channels['push'][number], payload: { title: string; body: string; url: string }): Promise<{ result: SendResult; error?: string }>;
  email(to: string, message: { subject: string; text: string }): Promise<{ result: SendResult; error?: string }>;
  dropTelegram(id: string): Promise<void>;
  dropPush(id: string): Promise<void>;
  log(row: LogRow): Promise<void>;
  roomUrl(reservationId: string): Promise<string>;
};

export const defaultNotifyDeps = (roomToken: string | null): NotifyDeps => ({
  channels: async (id) => {
    const c = await channelsFor(id);
    return emailEnabled() ? c : { ...c, email: [] };
  },
  telegram: sendTelegram,
  push: sendPush,
  email: sendEmail,
  dropTelegram: deleteTelegramLink,
  dropPush: (id) => deletePushSubscription({ id }),
  log: logNotification,
  roomUrl: async () => (roomToken ? `${serverEnv().APP_BASE_URL.replace(/\/$/, '')}/room/${roomToken}` : serverEnv().APP_BASE_URL),
});

/**
 * Sends one message to every Telegram chat, push subscription and email of a stay, in
 * each one's language, and logs every attempt. A blocked bot or a gone
 * subscription is removed (no retry). Never throws: notifications must not
 * break the guest's or staff's action.
 */
export async function notifyStay(reservationId: string, trigger: string, build: Build, deps: NotifyDeps): Promise<void> {
  try {
    const [channels, roomUrl] = await Promise.all([deps.channels(reservationId), deps.roomUrl(reservationId)]);
    const sends = [
      ...channels.telegram.map(async (c) => {
        const { t, locale } = await translatorFor(c.locale);
        const { result, error } = await deps.telegram(c.chatId, build(t, { locale, roomUrl }).text);
        if (result === 'blocked') await deps.dropTelegram(c.id).catch(() => undefined);
        await deps.log({ reservationId, channel: 'telegram', trigger, status: result, error });
      }),
      ...channels.push.map(async (s) => {
        const { t, locale } = await translatorFor(s.locale);
        const { result, error } = await deps.push(s, { title: t('notify.title'), body: build(t, { locale, roomUrl }).text, url: roomUrl });
        if (result === 'gone') await deps.dropPush(s.id).catch(() => undefined);
        await deps.log({ reservationId, channel: 'push', trigger, status: result, error });
      }),
      ...channels.email.map(async (e) => {
        const { t, locale } = await translatorFor(e.locale);
        const { result, error } = await deps.email(e.address, { subject: t('notify.title'), text: `${build(t, { locale, roomUrl }).text}

${roomUrl}` });
        await deps.log({ reservationId, channel: 'email', trigger, status: result, error });
      }),
    ];
    const settled = await Promise.allSettled(sends);
    for (const s of settled) if (s.status === 'rejected') console.error(`notify ${trigger} failed:`, (s.reason as Error)?.message);
  } catch (e) {
    console.error(`notify ${trigger} failed:`, (e as Error).message);
  }
}
