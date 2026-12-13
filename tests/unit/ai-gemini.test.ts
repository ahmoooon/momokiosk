import { describe, expect, it } from 'vitest';
import { AiBusy, FALLBACK_MODEL, PRIMARY_MODEL, generateWithFallback, isBusyError, modelConfig, type ModelClient } from '../../lib/ai/gemini.ts';

const ok = { calls: [{ name: 'respond', args: { text: 'hi' } }], content: { role: 'model', parts: [] } };
const busy = Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });

function script(results: (typeof ok | Error)[]) {
  const models: string[] = [];
  const client: ModelClient = async (model) => {
    models.push(model);
    const r = results.shift();
    if (!r) throw new Error('no more');
    if (r instanceof Error) throw r;
    return r;
  };
  const slept: number[] = [];
  const sleep = async (ms: number) => void slept.push(ms);
  return { client, models, slept, sleep };
}

describe('generateWithFallback', () => {
  it('asks the primary model once when it answers', async () => {
    const s = script([ok]);
    expect(await generateWithFallback(s.client, [], {}, s.sleep)).toBe(ok);
    expect(s.models).toEqual([PRIMARY_MODEL]);
  });
  it('retries the primary once after 1.5 s when it is busy', async () => {
    const s = script([busy, ok]);
    await generateWithFallback(s.client, [], {}, s.sleep);
    expect(s.models).toEqual([PRIMARY_MODEL, PRIMARY_MODEL]);
    expect(s.slept).toEqual([1500]);
  });
  it('then tries the fallback model', async () => {
    const s = script([busy, busy, ok]);
    await generateWithFallback(s.client, [], {}, s.sleep);
    expect(s.models).toEqual([PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL]);
  });
  it('gives up as busy when every model is busy', async () => {
    const s = script([busy, busy, busy]);
    await expect(generateWithFallback(s.client, [], {}, s.sleep)).rejects.toBeInstanceOf(AiBusy);
  });
  it('does not hide other errors behind the fallback', async () => {
    const bad = Object.assign(new Error('INVALID_ARGUMENT'), { status: 400 });
    const s = script([bad]);
    await expect(generateWithFallback(s.client, [], {}, s.sleep)).rejects.toBe(bad);
    expect(s.models).toEqual([PRIMARY_MODEL]);
  });
});

describe('isBusyError', () => {
  it.each([
    [Object.assign(new Error('x'), { status: 429 }), true],
    [Object.assign(new Error('x'), { status: 503 }), true],
    [new Error('got status: RESOURCE_EXHAUSTED'), true],
    [new TypeError('fetch failed'), true],
    [Object.assign(new Error('x'), { status: 400 }), false],
  ])('%s → %s', (e, expected) => expect(isBusyError(e)).toBe(expected));
});

it('uses the model IDs confirmed in docs/progress.md', () => {
  expect([PRIMARY_MODEL, FALLBACK_MODEL]).toEqual(['gemini-3.8-flash', 'gemini-3.1-flash-lite']);
});

describe('modelConfig', () => {
  const base = { temperature: 0.3, maxOutputTokens: 2048 };
  it('asks the primary model to think only a little', () => {
    expect(modelConfig(PRIMARY_MODEL, base)).toEqual({ ...base, thinkingConfig: { thinkingLevel: 'LOW' } });
  });
  it('sends the fallback model the config unchanged', () => {
    expect(modelConfig(FALLBACK_MODEL, base)).toEqual(base);
  });
});
