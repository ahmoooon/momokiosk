import { createHash } from 'node:crypto';

/** Realtime channel names. Pings carry no data; see migration 20261212000005. */
export const STAFF_TOPIC = 'staff';
export const EVENTS_TOPIC = 'events';
export const CHANGED_EVENT = 'changed';

/**
 * A stay's channel: a hash of its room token, so the channel name never
 * reveals the token. Must match SQL `public.room_topic`. Server-only.
 */
export function roomTopic(roomToken: string): string {
  return `stay:${createHash('sha256').update(roomToken).digest('hex')}`;
}
