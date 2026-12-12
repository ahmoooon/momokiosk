import { createHash } from 'node:crypto';

// Pings carry no data; see migration 20261212000005. Names live in channels.ts (browser-safe).
export { CHANGED_EVENT, EVENTS_TOPIC, STAFF_TOPIC } from './channels.ts';

/**
 * A stay's channel: a hash of its room token, so the channel name never
 * reveals the token. Must match SQL `public.room_topic`. Server-only.
 */
export function roomTopic(roomToken: string): string {
  return `stay:${createHash('sha256').update(roomToken).digest('hex')}`;
}
