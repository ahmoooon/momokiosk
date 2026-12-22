import { beforeEach, describe, expect, it } from 'vitest';
import type { AskAnswer } from '../../lib/ai/agent.ts';
import { ANSWER_TTL_MS, answerCache, cacheAnswer, cachedAnswer } from '../../lib/ai/answer-cache.ts';
import en from '../../messages/en.json';
import ms from '../../messages/ms.json';

const sample = en.kiosk.ask.samples[0];
const answer = (over: Partial<AskAnswer> = {}): AskAnswer => ({ reply: 'Try Restoran X.', places: [], route: null, request: null, checkedAt: '2026-12-23T01:00:00.000Z', ...over });

describe('sample-question answer cache', () => {
  beforeEach(() => answerCache.clear());

  it('serves a sample question again for 10 minutes, then asks Gemini again', async () => {
    await cacheAnswer('en', sample, [], answer(), 0);
    expect(await cachedAnswer('en', sample, [], ANSWER_TTL_MS - 1)).toEqual(answer());
    expect(await cachedAnswer('en', sample, [], ANSWER_TTL_MS)).toBeNull();
    expect(ANSWER_TTL_MS).toBe(10 * 60_000);
  });

  it('keeps each language apart and knows each language’s own samples', async () => {
    await cacheAnswer('en', sample, [], answer(), 0);
    expect(await cachedAnswer('ms', sample, [], 1)).toBeNull();
    await cacheAnswer('ms', ms.kiosk.ask.samples[0], [], answer({ reply: 'Cuba Restoran X.' }), 0);
    expect((await cachedAnswer('ms', ms.kiosk.ask.samples[0], [], 1))?.reply).toBe('Cuba Restoran X.');
  });

  it('includes the start screen samples', async () => {
    await cacheAnswer('en', en.kiosk.start.askSamples[1], [], answer(), 0);
    expect(await cachedAnswer('en', en.kiosk.start.askSamples[1], [], 1)).not.toBeNull();
  });

  it('never caches typed questions, follow-ups, prepared requests or the could-not-answer reply', async () => {
    await cacheAnswer('en', 'Where is a 24h pharmacy?', [], answer(), 0);
    await cacheAnswer('en', sample, [{ role: 'user', text: 'hi' }], answer(), 0);
    expect(await cachedAnswer('en', 'Where is a 24h pharmacy?', [], 1)).toBeNull();
    expect(await cachedAnswer('en', sample, [{ role: 'user', text: 'hi' }], 1)).toBeNull();
    expect(await cachedAnswer('en', sample, [], 1)).toBeNull();

    await cacheAnswer('en', sample, [], answer({ request: { category: 'towels', quantity: 2, notes: null } as AskAnswer['request'] }), 0);
    expect(await cachedAnswer('en', sample, [], 1)).toBeNull();
    await cacheAnswer('en', sample, [], answer({ reply: "Sorry, I couldn't work that out. Please try asking another way, or ask reception." }), 0);
    expect(await cachedAnswer('en', sample, [], 1)).toBeNull();
  });
});

it('offers ten sample questions, including the six added for the showcase', () => {
  expect(en.kiosk.ask.samples).toHaveLength(10);
  for (const q of ['What time does Big Buns open?', 'Where is the nearest train station?', 'Is there a shopping mall nearby?', 'How do I get to KLCC?', 'Any cafés open now near here?', 'Can I get two bottles of water?']) {
    expect(en.kiosk.ask.samples).toContain(q);
  }
});
