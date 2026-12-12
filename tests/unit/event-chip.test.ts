import { describe, expect, it } from 'vitest';
import { eventChip } from '../../lib/kiosk/event-chip.ts';
import { klLocalToIso } from '../../lib/time.ts';

const now = new Date(klLocalToIso('2026-12-12T14:00'));
const ev = (start: string, end: string | null = null) => ({
  startsAt: klLocalToIso(start),
  endsAt: end ? klLocalToIso(end) : null,
});

describe('eventChip', () => {
  it('is null without events', () => expect(eventChip([], now)).toBeNull());
  it('says now for a started event that has not ended', () =>
    expect(eventChip([ev('2026-12-12T13:00', '2026-12-12T16:00')], now)?.kind).toBe('now'));
  it('says tonight for today from 17:00', () => expect(eventChip([ev('2026-12-12T18:30')], now)?.kind).toBe('tonight'));
  it('says today for earlier today', () => expect(eventChip([ev('2026-12-12T15:00')], now)?.kind).toBe('today'));
  it('says tomorrow', () => expect(eventChip([ev('2026-12-13T10:00')], now)?.kind).toBe('tomorrow'));
  it('says later beyond tomorrow', () => expect(eventChip([ev('2026-12-15T10:00')], now)?.kind).toBe('later'));
  it('skips ended events and picks the earliest', () => {
    const chip = eventChip([ev('2026-12-14T10:00'), ev('2026-12-12T10:00', '2026-12-12T12:00'), ev('2026-12-13T09:00')], now);
    expect(chip).toEqual({ kind: 'tomorrow', startsAt: klLocalToIso('2026-12-13T09:00') });
  });
});
