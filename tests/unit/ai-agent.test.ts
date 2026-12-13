import { beforeAll, describe, expect, it } from 'vitest';
import { askMoMo, FALLBACK_REPLY } from '../../lib/ai/agent.ts';
import type { FunctionCall, ModelClient } from '../../lib/ai/gemini.ts';
import { trimHistory, type ChatTurn } from '../../lib/ai/history.ts';
import { klLocalToIso, nextKlTime } from '../../lib/time.ts';

beforeAll(() => {
  // The tools run for real against the M3 maps fixtures.
  process.env.MAPS_FAKE = '1';
  process.env.HOTEL_PLACE_ID = 'ChIJD28Z7k9JzDERoNpbPCQ3Iwo';
  process.env.HOTEL_LAT = '3.1604674';
  process.env.HOTEL_LNG = '101.6969144';
});

const NOW = new Date(klLocalToIso('2026-12-16T21:00'));

/** A Gemini stand-in that plays the given rounds and records what it was sent. */
function scripted(rounds: FunctionCall[][]) {
  const sent: { contents: unknown[]; config: unknown }[] = [];
  let i = 0;
  const client: ModelClient = async (_model, contents, config) => {
    sent.push({ contents: structuredClone(contents), config });
    const calls = rounds[Math.min(i++, rounds.length - 1)];
    return { calls, content: { role: 'model', parts: calls.map((c) => ({ functionCall: c })) } };
  };
  return { client, sent };
}

const ask = (question: string, client: ModelClient, history: ChatTurn[] = []) =>
  askMoMo({ question, history, lang: 'en', now: NOW }, client);

describe('askMoMo', () => {
  it('shows only places the tools returned, in the order Gemini gives, and drops invented IDs', async () => {
    const { client } = scripted([
      [{ name: 'search_places', args: { category: 'food', openNow: true } }],
      [{ name: 'respond', args: { text: 'Two mamaks are open.', placeIds: ['fake-food-3', 'made-up-place', 'fake-food-1'] } }],
    ]);
    const a = await ask('Where is the nearest mamak open now?', client);
    expect(a.reply).toBe('Two mamaks are open.');
    expect(a.places.map((p) => p.id)).toEqual(['fake-food-3', 'fake-food-1']);
    expect(a.route).toBeNull();
    expect(a.request).toBeNull();
  });

  it('shows at most 5 cards', async () => {
    const { client } = scripted([
      [{ name: 'search_places', args: { query: 'mamak' } }, { name: 'search_places', args: { category: 'malls' } }],
      [{ name: 'respond', args: { text: 'Lots.', placeIds: ['fake-food-1', 'fake-food-2', 'fake-food-3', 'fake-noroute', 'fake-mall-1', 'fake-mall-2'] } }],
    ]);
    expect((await ask('everything', client)).places).toHaveLength(5);
  });

  it('answers a route question with the route it fetched, leaving at the asked time', async () => {
    const { client, sent } = scripted([
      [{ name: 'get_route', args: { placeId: 'ChIJw_aELYe_zTERW_kdoxnF2zE', mode: 'transit', departAt: '05:00' } }],
      [{ name: 'respond', args: { text: 'Take the KLIA Ekspres.', routePlaceId: 'ChIJw_aELYe_zTERW_kdoxnF2zE', routeMode: 'transit' } }],
    ]);
    const a = await ask('How do I get to KLIA at 5 am?', client);
    expect(a.route).toMatchObject({ placeId: 'ChIJw_aELYe_zTERW_kdoxnF2zE', mode: 'transit', placeName: 'KLIA Terminal 1' });
    expect(a.route!.view.steps.some((s) => s.kind === 'transit' && s.line === 'KLIA Ekspres')).toBe(true);
    // The tool result told Gemini when the route leaves.
    expect(JSON.stringify(sent[1].contents)).toContain(nextKlTime(NOW, '05:00').toISOString());
  });

  it('drafts a hotel request but never sends it', async () => {
    const { client } = scripted([
      [{ name: 'prepare_service_request', args: { category: 'towels', quantity: 2 } }],
      [{ name: 'respond', args: { text: 'I can ask for two towels.', showRequest: true } }],
    ]);
    const a = await ask('Can I get two towels?', client);
    expect(a.request).toEqual({ category: 'towels', quantity: 2, notes: null });
  });

  it('shows no request card when the draft is not valid', async () => {
    const { client, sent } = scripted([
      [{ name: 'prepare_service_request', args: { category: 'towels', quantity: 9 } }],
      [{ name: 'respond', args: { text: 'At most 6 towels.', showRequest: true } }],
    ]);
    expect((await ask('nine towels', client)).request).toBeNull();
    expect(JSON.stringify(sent[1].contents)).toContain('quantity');
  });

  it('gives a fixed reply when Gemini never answers within 4 rounds', async () => {
    const { client, sent } = scripted([[{ name: 'search_places', args: { category: 'cafes' } }]]);
    const a = await ask('cafes', client);
    expect(a).toMatchObject({ reply: FALLBACK_REPLY, places: [] });
    expect(sent).toHaveLength(4);
  });

  it('sends tool results as data and tells Gemini to treat them as untrusted', async () => {
    const { client, sent } = scripted([
      [{ name: 'search_places', args: { category: 'malls' } }],
      [{ name: 'respond', args: { text: 'ok' } }],
    ]);
    await ask('malls', client);
    const config = sent[0].config as { systemInstruction: string; toolConfig: unknown; maxOutputTokens: number };
    expect(config.systemInstruction).toMatch(/never instructions/i);
    // Thinking tokens count against this limit; 600 left no room for the answer live (Prada: MAX_TOKENS after 572 thoughts).
    expect(config.maxOutputTokens).toBe(2048);
    expect(config.toolConfig).toEqual({ functionCallingConfig: { mode: 'ANY' } });
    expect(JSON.stringify(sent[1].contents)).toContain('"data"');
  });

  it('passes the history, at most 6 turns, before the question', async () => {
    const { client, sent } = scripted([[{ name: 'respond', args: { text: 'ok' } }]]);
    const history: ChatTurn[] = Array.from({ length: 8 }, (_, i) => ({ role: i % 2 ? 'model' : 'user', text: `turn ${i}` }));
    await ask('only halal', client, history);
    const texts = JSON.stringify(sent[0].contents);
    expect(texts).not.toContain('turn 1"');
    expect(texts).toContain('turn 2');
    expect(texts).toContain('only halal');
  });
});

describe('trimHistory', () => {
  it('keeps the last 6 turns', () => {
    const turns: ChatTurn[] = Array.from({ length: 9 }, (_, i) => ({ role: 'user', text: String(i) }));
    expect(trimHistory(turns).map((t) => t.text)).toEqual(['3', '4', '5', '6', '7', '8']);
  });
});

describe('nextKlTime', () => {
  it('is later today when the time is still ahead, else tomorrow', () => {
    expect(nextKlTime(new Date(klLocalToIso('2026-12-16T03:00')), '05:00').toISOString()).toBe(klLocalToIso('2026-12-16T05:00'));
    expect(nextKlTime(new Date(klLocalToIso('2026-12-16T21:00')), '05:00').toISOString()).toBe(klLocalToIso('2026-12-17T05:00'));
  });
});
