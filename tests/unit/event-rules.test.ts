import { describe, expect, it } from 'vitest';
import { bannerFor, DEFAULT_EVENT_MS, eventEndsAt, isEventEnded, pickBannerEvent } from '../../lib/rules/events.ts';

const now = new Date('2026-12-12T10:00:00Z');
const ev = (startsAt: string, endsAt: string | null = null) => ({ startsAt, endsAt });

describe('event rules', () => {
  it('defaults the end to 2 hours after the start', () => {
    expect(DEFAULT_EVENT_MS).toBe(7_200_000);
    expect(eventEndsAt(ev('2026-12-12T10:00:00Z')).toISOString()).toBe('2026-12-12T12:00:00.000Z');
    expect(eventEndsAt(ev('2026-12-12T10:00:00Z', '2026-12-12T10:30:00Z')).toISOString()).toBe('2026-12-12T10:30:00.000Z');
  });

  it('is ended from the end time onwards', () => {
    expect(isEventEnded(ev('2026-12-12T07:00:00Z', '2026-12-12T10:00:00Z'), now)).toBe(true);
    expect(isEventEnded(ev('2026-12-12T07:00:00Z', '2026-12-12T10:00:01Z'), now)).toBe(false);
    expect(isEventEnded(ev('2026-12-12T08:00:00Z'), now)).toBe(true);
  });

  it('shapes the banner around the 1 h and 24 h boundaries', () => {
    expect(bannerFor(ev('2026-12-12T10:59:00Z'), now)).toEqual({ kind: 'minutes', minutes: 59 });
    expect(bannerFor(ev('2026-12-12T10:00:30Z'), now)).toEqual({ kind: 'minutes', minutes: 1 });
    expect(bannerFor(ev('2026-12-12T11:00:00Z'), now)).toEqual({ kind: 'hours', hours: 1 });
    expect(bannerFor(ev('2026-12-13T09:59:00Z'), now)).toEqual({ kind: 'hours', hours: 23 });
    expect(bannerFor(ev('2026-12-13T10:00:00Z'), now)).toEqual({ kind: 'later' });
    expect(bannerFor(ev('2026-12-12T09:00:00Z'), now)).toEqual({ kind: 'now' });
    expect(bannerFor(ev('2026-12-12T10:00:00Z'), now)).toEqual({ kind: 'now' });
    expect(bannerFor(ev('2026-12-12T07:00:00Z', '2026-12-12T09:00:00Z'), now)).toBeNull();
  });

  it('picks the earliest event that has not ended', () => {
    const ended = { id: 'a', ...ev('2026-12-12T06:00:00Z', '2026-12-12T07:00:00Z') };
    const later = { id: 'b', ...ev('2026-12-14T10:00:00Z') };
    const soon = { id: 'c', ...ev('2026-12-12T12:00:00Z') };
    expect(pickBannerEvent([ended, later, soon], now)?.id).toBe('c');
    expect(pickBannerEvent([ended], now)).toBeNull();
    expect(pickBannerEvent([], now)).toBeNull();
  });
});
