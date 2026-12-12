import { describe, expect, it } from 'vitest';
import { greetingFor } from '../../lib/kiosk/greeting.ts';
import { klLocalToIso } from '../../lib/time.ts';

const at = (hhmm: string) => new Date(klLocalToIso(`2026-12-12T${hhmm}`));

describe('greetingFor (Kuala Lumpur time)', () => {
  it.each([
    ['04:59', 'evening'],
    ['05:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['17:59', 'afternoon'],
    ['18:00', 'evening'],
    ['00:30', 'evening'],
  ])('%s is %s', (hhmm, part) => expect(greetingFor(at(hhmm))).toBe(part));
});
