import { describe, expect, it, vi } from 'vitest';
import { markCurrent, planChunks, runTranslate, textHash, type TranslateModel } from '../../lib/i18n/translate-messages.ts';

const en = { a: { hi: 'Hello {name}', bye: 'Bye' }, n: '{count, plural, one {# night} other {# nights}}' };

describe('planChunks', () => {
  it('queues keys that are missing or whose English changed, in chunks', () => {
    const state = { 'a.hi': textHash('Hello {name}'), 'a.bye': textHash('Goodbye') };
    const tr = { a: { hi: 'Bonjour {name}', bye: 'Au revoir' } };
    expect(planChunks(en, tr, state, 60)).toEqual([[{ key: 'a.bye', text: 'Bye' }, { key: 'n', text: en.n }]]);
    expect(planChunks(en, {}, {}, 2).map((c) => c.length)).toEqual([2, 1]);
  });
});

function setup(model: TranslateModel) {
  const files: Record<string, object> = { fr: {} };
  let state: Record<string, Record<string, string>> = {};
  const sleep = vi.fn(async () => {});
  const deps = {
    en,
    locales: ['fr' as const],
    read: (l: string) => structuredClone(files[l] ?? {}),
    write: vi.fn((l: string, o: object) => void (files[l] = structuredClone(o))),
    readState: () => structuredClone(state),
    saveState: vi.fn((s: typeof state) => void (state = structuredClone(s))),
    model,
    sleep,
    chunkSize: 2,
    log: () => {},
  };
  return { deps, files, getState: () => state, sleep };
}

const good: TranslateModel = async (items) =>
  Object.fromEntries(items.map((i) => [i.key, i.key === 'n' ? '{count, plural, one {# nuit} other {# nuits}}' : `FR ${i.text}`]));

describe('runTranslate', () => {
  it('translates, writes the file and saves state after each chunk, waiting 5 s between requests', async () => {
    const { deps, files, getState, sleep } = setup(good);
    const report = await runTranslate(deps);
    expect(files.fr).toEqual({ a: { hi: 'FR Hello {name}', bye: 'FR Bye' }, n: '{count, plural, one {# nuit} other {# nuits}}' });
    expect(deps.saveState).toHaveBeenCalledTimes(2);
    expect(getState().fr['a.bye']).toBe(textHash('Bye'));
    expect(sleep).toHaveBeenCalledWith(5000);
    expect(report.failed).toEqual([]);
  });

  it('retries a broken string once, then leaves it out and reports it', async () => {
    const model = vi.fn<TranslateModel>(async (items) => Object.fromEntries(items.map((i) => [i.key, i.key === 'a.hi' ? 'Bonjour' : `FR ${i.text}`])));
    const { deps, files } = setup(model);
    const report = await runTranslate(deps);
    expect(report.failed).toEqual([{ locale: 'fr', key: 'a.hi', reason: 'placeholders' }]);
    expect((files.fr as { a: { hi?: string } }).a.hi).toBeUndefined();
    expect(model).toHaveBeenCalledTimes(3); // 2 chunks + 1 retry
  });

  it('resumes after an interruption without redoing finished chunks', async () => {
    let calls = 0;
    const flaky: TranslateModel = async (items) => {
      calls++;
      if (calls === 2) throw new Error('quota');
      return good(items, 'fr');
    };
    const { deps } = setup(flaky);
    await expect(runTranslate(deps)).rejects.toThrow('quota');
    const model = vi.fn(good);
    await runTranslate({ ...deps, model });
    expect(model).toHaveBeenCalledTimes(1);
    expect(model.mock.calls[0][0].map((i) => i.key)).toEqual(['n']);
  });
});

describe('markCurrent', () => {
  it('records the English of every translated key', () => {
    expect(markCurrent(en, { a: { hi: 'Bonjour {name}' } })).toEqual({ 'a.hi': textHash('Hello {name}') });
  });
});
