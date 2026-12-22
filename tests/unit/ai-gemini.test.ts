import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiBusy, BUSY_REST_MS, CALL_TIMEOUT_MS, FALLBACK_MODEL, FLASH, FLASH_LITE, PRIMARY_MODEL, PRIMARY_REST_MS, generateWithFallback, isBusyError, primaryRest, modelConfig, type ModelClient } from '../../lib/ai/gemini.ts';

const ok = { calls: [{ name: 'respond', args: { text: 'hi' } }], content: { role: 'model', parts: [] } };
const busy = Object.assign(new Error('high demand'), { status: 503 });
const quota = Object.assign(new Error('RESOURCE_EXHAUSTED: exceeded your current quota'), { status: 429 });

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
  beforeEach(() => {
    primaryRest.until = 0;
  });
  it('asks the primary model once when it answers', async () => {
    const s = script([ok]);
    expect(await generateWithFallback(s.client, [], {}, s.sleep)).toBe(ok);
    expect(s.models).toEqual([PRIMARY_MODEL]);
  });
  it('goes straight to the fallback when the primary is busy, and rests the primary for a minute', async () => {
    const s = script([busy, ok, ok, ok]);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000 + BUSY_REST_MS - 1);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000 + BUSY_REST_MS);
    expect(s.models).toEqual([PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, PRIMARY_MODEL]);
    expect(BUSY_REST_MS).toBe(60_000);
  });
  it('retries the fallback once after 1.5 s', async () => {
    const s = script([busy, busy, ok]);
    expect(await generateWithFallback(s.client, [], {}, s.sleep)).toBe(ok);
    expect(s.models).toEqual([PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL]);
    expect(s.slept).toEqual([1500]);
  });
  describe('a call that hangs', () => {
    afterEach(() => vi.useRealTimers());
    it('gives up on the primary after CALL_TIMEOUT_MS and goes straight to the fallback', async () => {
      vi.useFakeTimers();
      const models: string[] = [];
      const client: ModelClient = (model) => {
        models.push(model);
        return model === PRIMARY_MODEL ? new Promise(() => {}) : Promise.resolve(ok);
      };
      const reply = generateWithFallback(client, [], {}, async () => {});
      await vi.advanceTimersByTimeAsync(CALL_TIMEOUT_MS);
      expect(await reply).toBe(ok);
      expect(models).toEqual([PRIMARY_MODEL, FALLBACK_MODEL]);
      expect(CALL_TIMEOUT_MS).toBeLessThanOrEqual(25_000);
    });
  });
  it('gives up as busy when every model is busy', async () => {
    const s = script([busy, busy, busy]);
    await expect(generateWithFallback(s.client, [], {}, s.sleep)).rejects.toBeInstanceOf(AiBusy);
  });
  it('goes straight to the fallback when the primary is out of quota, without waiting', async () => {
    const s = script([quota, ok]);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000);
    expect(s.models).toEqual([PRIMARY_MODEL, FALLBACK_MODEL]);
    expect(s.slept).toEqual([]);
  });
  it('rests the primary for a while after a quota error, then tries it again', async () => {
    const s = script([quota, ok, ok, ok]);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000 + PRIMARY_REST_MS - 1);
    await generateWithFallback(s.client, [], {}, s.sleep, () => 1000 + PRIMARY_REST_MS);
    expect(s.models).toEqual([PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, PRIMARY_MODEL]);
  });
  it('is busy when the fallback fails twice while the primary rests', async () => {
    const s = script([quota, busy, busy]);
    await expect(generateWithFallback(s.client, [], {}, s.sleep, () => 1000)).rejects.toBeInstanceOf(AiBusy);
    expect(s.models).toEqual([PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL]);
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
  expect([FLASH, FLASH_LITE]).toEqual(['gemini-3.8-flash', 'gemini-3.1-flash-lite']);
});

it('asks Flash-Lite first (it answered reliably while Flash was overloaded) and falls back to Flash', () => {
  expect([PRIMARY_MODEL, FALLBACK_MODEL]).toEqual([FLASH_LITE, FLASH]);
});

describe('modelConfig', () => {
  const base = { temperature: 0.3, maxOutputTokens: 2048 };
  it('asks Flash to think only a little', () => {
    expect(modelConfig(FLASH, base)).toEqual({ ...base, thinkingConfig: { thinkingLevel: 'LOW' } });
  });
  it('sends Flash-Lite the config unchanged', () => {
    expect(modelConfig(FLASH_LITE, base)).toEqual(base);
  });
});
