import { describe, expect, it } from 'vitest';
import { POPULAR_LIMIT, rankQuestions, shareableQuestion } from '../../lib/db/ask-questions.ts';

describe('shareableQuestion', () => {
  it('keeps an ordinary question, tidied', () => {
    expect(shareableQuestion('  Where can I buy   a SIM card? ')).toBe('Where can I buy a SIM card?');
  });
  it.each([
    'Call me on 012-345 6789',
    'I am in room 204',
    'Email me at a@b.com',
    'Is https://x.com safe?',
    'Ring +sixty please',
    'hi',
    'x'.repeat(121),
  ])('never keeps %s', (q) => expect(shareableQuestion(q)).toBeNull());
});

describe('rankQuestions', () => {
  const rows = (q: string, n: number) => Array.from({ length: n }, () => ({ question: q }));
  it('returns questions asked at least twice, most asked first, ignoring case, at most five', () => {
    const r = rankQuestions(
      [...rows('Where can I buy a SIM card?', 3), ...rows('where can i buy a sim card?', 1), ...rows('Is the area safe at night?', 2), ...rows('Only once here', 1), ...['a', 'b', 'c', 'd', 'e'].flatMap((x) => rows(`Question ${x} padded`, 2))],
      [],
    );
    expect(r[0]).toBe('Where can I buy a SIM card?');
    expect(r).not.toContain('Only once here');
    expect(r).toHaveLength(POPULAR_LIMIT);
    expect(POPULAR_LIMIT).toBe(5);
  });
  it('leaves out questions that are already sample chips', () => {
    expect(rankQuestions(rows('How do I get to KLCC?', 4), ['How do I get to KLCC?'])).toEqual([]);
  });
});
