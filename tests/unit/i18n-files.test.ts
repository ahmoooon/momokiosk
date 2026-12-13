import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSeed } from '../../lib/db/seed.ts';
import { checkLocale } from '../../lib/i18n/check.ts';
import { bundledSourceTexts } from '../../lib/i18n/content-sources.ts';
import { DEFAULT_LOCALE, LOCALES } from '../../lib/i18n/locales.ts';

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const en = read('messages/en.json');
const translated = LOCALES.filter((l) => l !== DEFAULT_LOCALE);

describe('the 15 translated message files (M7)', () => {
  it.each(translated)('%s has every key, nothing extra, and safe messages', (locale) => {
    expect(checkLocale(en, read(`messages/${locale}.json`), locale)).toEqual({ missing: [], extra: [], errors: [] });
  });

  it.each(translated)('%s bundles every published menu and sample-event text', (locale) => {
    const content = read(`messages/content/${locale}.json`) as Record<string, string>;
    const missing = bundledSourceTexts().filter((t) => !content[t]?.trim());
    expect(missing).toEqual([]);
    expect(Object.keys(content).filter((k) => !bundledSourceTexts().includes(k))).toEqual([]);
  });
});

it('the bundled list covers the seeded sample events', () => {
  const s = buildSeed({ today: '2026-12-14', secret: 'x'.repeat(32), demoGuests: { a: { name: 'A', email: 'a@x.y' }, b: { name: 'B', email: 'b@x.y' } } });
  const texts = s.events.flatMap((e) => [e.title, e.description, e.venue, e.requirements]).filter((x): x is string => !!x);
  expect(texts.filter((t) => !bundledSourceTexts().includes(t))).toEqual([]);
});
