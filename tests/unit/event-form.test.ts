import { describe, expect, it } from 'vitest';
import { eventFormSchema, failedFields } from '../../lib/rules/event-form.ts';

const valid = {
  title: ' Pottery night ',
  description: 'Hands-on clay session.',
  venue: 'Level 2',
  startsAt: '2026-12-12T18:30',
  endsAt: '2026-12-12T20:00',
  feeMyr: '30',
  requirements: '',
  registrationUrl: 'https://example.com/r',
  availability: 'limited',
};

describe('eventFormSchema', () => {
  it('parses form strings into an EventInput', () => {
    expect(eventFormSchema.parse(valid)).toEqual({
      title: 'Pottery night',
      description: 'Hands-on clay session.',
      venue: 'Level 2',
      startsAt: '2026-12-12T10:30:00.000Z',
      endsAt: '2026-12-12T12:00:00.000Z',
      feeMyr: 30,
      requirements: null,
      registrationUrl: 'https://example.com/r',
      availability: 'limited',
    });
  });

  it('treats blanks as absent', () => {
    const r = eventFormSchema.parse({ ...valid, endsAt: '', feeMyr: '', registrationUrl: '' });
    expect([r.endsAt, r.feeMyr, r.registrationUrl]).toEqual([null, null, null]);
  });

  it('rejects bad input with the field path', () => {
    const fail = (patch: Record<string, string>) => {
      const r = eventFormSchema.safeParse({ ...valid, ...patch });
      return r.success ? null : r.error.issues.map((i) => i.path.join('.'));
    };
    expect(fail({ registrationUrl: 'http://x.test' })).toEqual(['registrationUrl']);
    expect(fail({ registrationUrl: 'javascript:alert(1)' })).toEqual(['registrationUrl']);
    expect(fail({ endsAt: '2026-12-12T18:30' })).toEqual(['endsAt']);
    expect(fail({ title: '   ' })).toEqual(['title']);
    expect(fail({ title: 'x'.repeat(121) })).toEqual(['title']);
    expect(fail({ description: 'x'.repeat(2001) })).toEqual(['description']);
    expect(fail({ venue: 'x'.repeat(121) })).toEqual(['venue']);
    expect(fail({ requirements: 'x'.repeat(501) })).toEqual(['requirements']);
    expect(fail({ feeMyr: '-1' })).toEqual(['feeMyr']);
    expect(fail({ feeMyr: '100001' })).toEqual(['feeMyr']);
    expect(fail({ feeMyr: 'abc' })).toEqual(['feeMyr']);
    expect(fail({ startsAt: 'tomorrow' })).toEqual(['startsAt']);
    expect(fail({ availability: 'maybe' })).toEqual(['availability']);
  });
});

describe('failedFields', () => {
  it('lists each failing field once', () => {
    const r = eventFormSchema.safeParse({ ...valid, title: '', registrationUrl: 'http://x.test', endsAt: '2026-12-12T18:00' });
    expect(r.success).toBe(false);
    if (!r.success) expect(failedFields(r.error).sort()).toEqual(['endsAt', 'registrationUrl', 'title']);
  });
  it('names a non-object body "form"', () => {
    const r = eventFormSchema.safeParse(null);
    if (!r.success) expect(failedFields(r.error)).toEqual(['form']);
  });
});
