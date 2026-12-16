import { createHash, timingSafeEqual } from 'node:crypto';
import { generateToken } from '../ids/tokens.ts';
import { getServiceClient } from './client.ts';

// Telegram links, push subscriptions and the notification log (M9). All server-only.

export const LINK_TOKEN_TTL_MS = 15 * 60_000;
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type Channels = {
  telegram: { id: string; chatId: number; locale: string }[];
  push: { id: string; endpoint: string; p256dh: string; auth: string; locale: string }[];
  email: { address: string; locale: string }[];
};

export async function createLinkToken(reservationId: string, locale: string): Promise<string> {
  const token = generateToken();
  const { error } = await getServiceClient()
    .from('telegram_link_tokens')
    .insert({ token_hash: hashToken(token), reservation_id: reservationId, locale, expires_at: new Date(Date.now() + LINK_TOKEN_TTL_MS).toISOString() });
  if (error) throw new Error(`link token insert failed: ${error.code}`);
  return token;
}

export type Redeemed = { ok: true; reservationId: string; locale: string } | { ok: false; reason: 'expired' | 'used' | 'unknown' };

/** Single use: the token is claimed atomically, then the chat is linked to its stay. */
export async function redeemLinkToken(token: string, chatId: number): Promise<Redeemed> {
  const db = getServiceClient();
  const hash = hashToken(token);
  const { data: claimed, error } = await db
    .from('telegram_link_tokens')
    .update({ used_at: new Date().toISOString() })
    .eq('token_hash', hash)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .select('reservation_id, locale');
  if (error) throw new Error(`link token claim failed: ${error.code}`);
  if (!claimed?.length) {
    const { data: row } = await db.from('telegram_link_tokens').select('used_at').eq('token_hash', hash).maybeSingle();
    return { ok: false, reason: !row ? 'unknown' : row.used_at ? 'used' : 'expired' };
  }
  const { reservation_id, locale } = claimed[0];
  const { error: linkError } = await db
    .from('telegram_links')
    .upsert({ reservation_id, chat_id: chatId, locale }, { onConflict: 'reservation_id,chat_id' });
  if (linkError) throw new Error(`telegram link insert failed: ${linkError.code}`);
  return { ok: true, reservationId: reservation_id, locale };
}

export async function unlinkChat(chatId: number): Promise<number> {
  const { data, error } = await getServiceClient().from('telegram_links').delete().eq('chat_id', chatId).select('id');
  if (error) throw new Error(`telegram unlink failed: ${error.code}`);
  return data.length;
}

export async function channelsFor(reservationId: string): Promise<Channels> {
  const db = getServiceClient();
  const [tg, push, email] = await Promise.all([
    db.from('telegram_links').select('id, chat_id, locale').eq('reservation_id', reservationId),
    db.from('push_subscriptions').select('id, endpoint, p256dh, auth, locale').eq('reservation_id', reservationId),
    db.from('email_subscriptions').select('locale, reservations!inner(guest_email)').eq('reservation_id', reservationId),
  ]);
  if (tg.error || push.error || email.error) throw new Error('channels read failed');
  return {
    telegram: tg.data.map((r) => ({ id: r.id, chatId: r.chat_id, locale: r.locale })),
    push: push.data,
    email: email.data.map((r) => ({ address: r.reservations.guest_email, locale: r.locale })),
  };
}

export async function savePushSubscription(s: { reservationId: string; endpoint: string; p256dh: string; auth: string; locale: string }): Promise<void> {
  const { error } = await getServiceClient()
    .from('push_subscriptions')
    .upsert({ reservation_id: s.reservationId, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, locale: s.locale }, { onConflict: 'endpoint' });
  if (error) throw new Error(`push subscription save failed: ${error.code}`);
}

export async function deletePushSubscription(match: { id: string } | { endpoint: string; reservationId: string }): Promise<void> {
  const q = getServiceClient().from('push_subscriptions').delete();
  const { error } = 'id' in match ? await q.eq('id', match.id) : await q.eq('endpoint', match.endpoint).eq('reservation_id', match.reservationId);
  if (error) throw new Error(`push subscription delete failed: ${error.code}`);
}

export async function deleteTelegramLink(id: string): Promise<void> {
  const { error } = await getServiceClient().from('telegram_links').delete().eq('id', id);
  if (error) throw new Error(`telegram link delete failed: ${error.code}`);
}

/** Check-in: email updates start, in the kiosk language. True only the first time (a repeated check-in call sends nothing). */
export async function startEmailUpdates(reservationId: string, locale: string): Promise<boolean> {
  const { data, error } = await getServiceClient()
    .from('email_subscriptions')
    .upsert({ reservation_id: reservationId, locale }, { onConflict: 'reservation_id', ignoreDuplicates: true })
    .select('reservation_id');
  if (error) throw new Error(`email updates start failed: ${error.code}`);
  return data.length > 0;
}

/** Check-out: the guest stops getting updates on every channel. */
export async function removeChannels(reservationId: string): Promise<void> {
  const db = getServiceClient();
  const results = await Promise.all([
    db.from('telegram_links').delete().eq('reservation_id', reservationId),
    db.from('push_subscriptions').delete().eq('reservation_id', reservationId),
    db.from('telegram_link_tokens').delete().eq('reservation_id', reservationId),
    db.from('email_subscriptions').delete().eq('reservation_id', reservationId),
  ]);
  if (results.some((r) => r.error)) throw new Error('channel clean-up failed');
}

export type LogRow = { reservationId: string | null; channel: 'telegram' | 'push' | 'email'; trigger: string; status: string; error?: string | null };

export async function logNotification(row: LogRow): Promise<void> {
  const { error } = await getServiceClient()
    .from('notification_log')
    .insert({ reservation_id: row.reservationId, channel: row.channel, trigger: row.trigger, status: row.status, error: row.error?.slice(0, 200) ?? null });
  if (error) console.error('notification log failed:', error.code);
}

export type DueReminder = { reservationId: string; eventTitle: string; startsAt: string };

/**
 * Reminders for events starting within the hour, claimed atomically (notified_at)
 * so a run every minute sends each one once.
 */
export async function claimDueReminders(now: Date): Promise<DueReminder[]> {
  const db = getServiceClient();
  const soon = new Date(now.getTime() + 60 * 60_000).toISOString();
  const { data, error } = await db
    .from('reminders')
    .select('id, events!inner(starts_at)')
    .is('notified_at', null)
    .gt('events.starts_at', now.toISOString())
    .lte('events.starts_at', soon);
  if (error) throw new Error(`due reminders read failed: ${error.code}`);
  if (!data.length) return [];
  const { data: claimed, error: claimError } = await db
    .from('reminders')
    .update({ notified_at: now.toISOString() })
    .in('id', data.map((r) => r.id))
    .is('notified_at', null)
    .select('reservation_id, events!inner(title, starts_at), reservations!inner(status)');
  if (claimError) throw new Error(`reminder claim failed: ${claimError.code}`);
  return claimed
    .filter((r) => r.reservations.status === 'checked_in')
    .map((r) => ({ reservationId: r.reservation_id, eventTitle: r.events.title, startsAt: r.events.starts_at }));
}

export async function cronKeyMatches(name: string, given: string | null): Promise<boolean> {
  if (!given) return false;
  const { data, error } = await getServiceClient().from('cron_keys').select('key').eq('name', name).maybeSingle();
  if (error || !data) return false;
  const a = Buffer.from(data.key);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
