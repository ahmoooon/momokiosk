import { describe, expect, it } from 'vitest';
import { LOCALES, LOCALE_META, isLocale, mergeMessages } from '../../lib/i18n/locales.ts';

describe('locales', () => {
  it('lists 16 locales', () => expect(LOCALES).toHaveLength(16));
  it('marks only Arabic as right-to-left', () => {
    expect(LOCALE_META.ar.dir).toBe('rtl');
    for (const l of LOCALES) if (l !== 'ar') expect(LOCALE_META[l].dir, l).toBe('ltr');
  });
  it('deep-merges messages with the override winning', () => {
    expect(mergeMessages({ a: { b: 'en', c: 'en' } }, { a: { b: 'x' } })).toEqual({ a: { b: 'x', c: 'en' } });
  });
  it('rejects unknown locales', () => {
    expect(isLocale('xx')).toBe(false);
    expect(isLocale('zh-Hant')).toBe(true);
  });
});
