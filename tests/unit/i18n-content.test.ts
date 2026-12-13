import { describe, expect, it, vi } from 'vitest';
import { AiBusy } from '../../lib/ai/gemini.ts';
import { sourceHash, translateContent, type CacheRow, type ContentDeps, type ContentField } from '../../lib/i18n/content.ts';

const f = (id: string, text: string, field = 'name'): ContentField => ({ table: 'menu_items', id, field, text });
const key = (x: ContentField) => `${x.table}:${x.id}:${x.field}`;

function deps(over: Partial<ContentDeps> = {}) {
  const written: CacheRow[] = [];
  const d: ContentDeps = {
    readCache: vi.fn(async () => []),
    writeCache: vi.fn(async (rows: CacheRow[]) => void written.push(...rows)),
    bundled: vi.fn(async () => ({})),
    model: vi.fn(async (texts: string[]) => texts.map((t) => `JA ${t}`)),
    allow: vi.fn(async () => true),
    timeoutMs: 200,
    ...over,
  };
  return { d, written };
}

describe('translateContent', () => {
  it('English needs nothing', async () => {
    const { d } = deps();
    const out = await translateContent([f('1', 'Classic Beef')], 'en', d);
    expect(out.get('menu_items:1:name')).toBe('Classic Beef');
    expect(d.readCache).not.toHaveBeenCalled();
    expect(d.model).not.toHaveBeenCalled();
  });

  it('uses a cached translation whose English still matches', async () => {
    const x = f('1', 'Classic Beef');
    const { d } = deps({ readCache: vi.fn(async () => [{ ...x, locale: 'ja' as const, translated: 'クラシックビーフ', hash: sourceHash('Classic Beef') }]) });
    const out = await translateContent([x], 'ja', d);
    expect(out.get(key(x))).toBe('クラシックビーフ');
    expect(d.model).not.toHaveBeenCalled();
  });

  it('ignores a cached translation of older English and translates again', async () => {
    const x = f('1', 'Classic Beef Deluxe');
    const { d, written } = deps({ readCache: vi.fn(async () => [{ ...x, locale: 'ja' as const, translated: 'クラシックビーフ', hash: sourceHash('Classic Beef') }]) });
    const out = await translateContent([x], 'ja', d);
    expect(out.get(key(x))).toBe('JA Classic Beef Deluxe');
    expect(written).toEqual([{ ...x, locale: 'ja' as const, translated: 'JA Classic Beef Deluxe', hash: sourceHash('Classic Beef Deluxe') }]);
  });

  it('uses bundled translations of the published menu without asking Gemini', async () => {
    const { d } = deps({ bundled: vi.fn(async () => ({ 'Classic Beef': 'クラシックビーフ' })) });
    const out = await translateContent([f('1', 'Classic Beef')], 'ja', d);
    expect(out.get('menu_items:1:name')).toBe('クラシックビーフ');
    expect(d.model).not.toHaveBeenCalled();
  });

  it('asks Gemini once for every missing text, each text once', async () => {
    const { d, written } = deps();
    const xs = [f('1', 'Kimchi'), f('2', 'Fries'), f('3', 'Kimchi'), f('3', '', 'description')];
    const out = await translateContent(xs, 'ja', d);
    expect(d.model).toHaveBeenCalledTimes(1);
    expect(d.model).toHaveBeenCalledWith(['Kimchi', 'Fries'], 'ja');
    expect(out.get('menu_items:3:name')).toBe('JA Kimchi');
    expect(out.get('menu_items:3:description')).toBe('');
    expect(written).toHaveLength(3);
  });

  it('a wrong number of answers keeps everything English and caches nothing', async () => {
    const { d, written } = deps({ model: vi.fn(async () => ['only one']) });
    const out = await translateContent([f('1', 'Kimchi'), f('2', 'Fries')], 'ja', d);
    expect([...out.values()]).toEqual(['Kimchi', 'Fries']);
    expect(written).toEqual([]);
  });

  it('a blank answer keeps that text English', async () => {
    const { d } = deps({ model: vi.fn(async () => ['キムチ', '  ']) });
    const out = await translateContent([f('1', 'Kimchi'), f('2', 'Fries')], 'ja', d);
    expect([...out.values()]).toEqual(['キムチ', 'Fries']);
  });

  it('Gemini busy: English', async () => {
    const { d } = deps({ model: vi.fn(async () => Promise.reject(new AiBusy('busy'))) });
    const out = await translateContent([f('1', 'Kimchi')], 'ja', d);
    expect(out.get('menu_items:1:name')).toBe('Kimchi');
  });

  it('Gemini slower than the limit: English now', async () => {
    const { d } = deps({ timeoutMs: 20, model: vi.fn(() => new Promise<string[]>((r) => setTimeout(() => r(['キムチ']), 200))) });
    const out = await translateContent([f('1', 'Kimchi')], 'ja', d);
    expect(out.get('menu_items:1:name')).toBe('Kimchi');
  });

  it('over the shared limit: English, Gemini not asked', async () => {
    const { d } = deps({ allow: vi.fn(async () => false) });
    const out = await translateContent([f('1', 'Kimchi')], 'ja', d);
    expect(out.get('menu_items:1:name')).toBe('Kimchi');
    expect(d.model).not.toHaveBeenCalled();
  });

  it('a cache that cannot be read still shows English', async () => {
    const { d } = deps({ readCache: vi.fn(async () => Promise.reject(new Error('db down'))), allow: vi.fn(async () => false) });
    const out = await translateContent([f('1', 'Kimchi')], 'ja', d);
    expect(out.get('menu_items:1:name')).toBe('Kimchi');
  });
});
