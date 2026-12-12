import { describe, expect, it } from 'vitest';
import { CHANGED_EVENT, EVENTS_TOPIC, roomTopic, STAFF_TOPIC } from '../../lib/realtime/topics.ts';

const token = '0123456789abcdef0123456789abcdef';

describe('roomTopic', () => {
  it('matches the SQL room_topic for a fixed token', () => {
    expect(roomTopic(token)).toBe('stay:3eb1bd439947eb762998e566ccc2e099c791118b2f40579cc4f7da2b5061b7f9');
  });
  it('never contains the token itself', () => {
    expect(roomTopic(token)).not.toContain(token);
  });
  it('exports the shared topic names', () => {
    expect([STAFF_TOPIC, EVENTS_TOPIC, CHANGED_EVENT]).toEqual(['staff', 'events', 'changed']);
  });
});
