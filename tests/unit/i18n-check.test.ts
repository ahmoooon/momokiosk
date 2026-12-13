import { describe, expect, it } from 'vitest';
import { checkLocale, PLURAL_CATEGORIES } from '../../lib/i18n/check.ts';

const en = {
  a: { hello: 'Hello {name}', plain: 'Plain' },
  rooms: '{count, plural, one {# room} other {# rooms}}',
};

describe('checkLocale', () => {
  it('passes a complete, faithful translation', () => {
    const fr = { a: { hello: 'Bonjour {name}', plain: 'Simple' }, rooms: '{count, plural, one {# chambre} other {# chambres}}' };
    expect(checkLocale(en, fr, 'fr')).toEqual({ missing: [], extra: [], errors: [] });
  });

  it('reports extra and missing keys', () => {
    const r = checkLocale(en, { a: { hello: 'Hi {name}', other: 'x' }, rooms: en.rooms }, 'fr');
    expect(r.extra).toEqual(['a.other']);
    expect(r.missing).toEqual(['a.plain']);
  });

  it('rejects a dropped placeholder', () => {
    const r = checkLocale(en, { ...en, a: { hello: 'Bonjour', plain: 'x' } }, 'fr');
    expect(r.errors).toEqual([{ key: 'a.hello', reason: 'placeholders' }]);
  });

  it('rejects a message that does not parse', () => {
    const r = checkLocale(en, { ...en, a: { hello: 'Bonjour {name', plain: 'x' } }, 'fr');
    expect(r.errors).toEqual([{ key: 'a.hello', reason: 'syntax' }]);
  });

  it('rejects a plural without other', () => {
    const r = checkLocale(en, { ...en, rooms: '{count, plural, one {# chambre}}' }, 'fr');
    expect(r.errors).toEqual([{ key: 'rooms', reason: 'plural' }]);
  });

  it('accepts each language’s own plural categories', () => {
    expect(checkLocale(en, { ...en, rooms: '{count, plural, one {# комната} few {# комнаты} many {# комнат} other {# комнаты}}' }, 'ru').errors).toEqual([]);
    expect(checkLocale(en, { ...en, rooms: '{count, plural, other {#部屋}}' }, 'ja').errors).toEqual([]);
    expect(checkLocale(en, { ...en, rooms: '{count, plural, =0 {لا غرف} one {غرفة} other {# غرف}}' }, 'ar').errors).toEqual([]);
  });

  it('rejects a category the language does not have', () => {
    const r = checkLocale(en, { ...en, rooms: '{count, plural, dual {غرفتان} other {# غرف}}' }, 'ar');
    expect(r.errors).toEqual([{ key: 'rooms', reason: 'plural' }]);
  });

  it('knows Arabic has six categories and Japanese one', () => {
    expect(PLURAL_CATEGORIES.ar.sort()).toEqual(['few', 'many', 'one', 'other', 'two', 'zero']);
    expect(PLURAL_CATEGORIES.ja).toEqual(['other']);
  });

  it('checks list items one by one', () => {
    const enL = { tips: ['One {x}', 'Two'] };
    expect(checkLocale(enL, { tips: ['Un {x}', 'Deux'] }, 'fr')).toEqual({ missing: [], extra: [], errors: [] });
    expect(checkLocale(enL, { tips: ['Un'] }, 'fr')).toEqual({ missing: ['tips.1'], extra: [], errors: [{ key: 'tips.0', reason: 'placeholders' }] });
  });

  it('staff wording stays English: not missing when left out, extra when translated', () => {
    const enS = { a: 'A', staff: { title: 'Reservations' } };
    expect(checkLocale(enS, { a: 'Á' }, 'fr')).toEqual({ missing: [], extra: [], errors: [] });
    expect(checkLocale(enS, { a: 'Á', staff: { title: 'Réservations' } }, 'fr').extra).toEqual(['staff.title']);
  });
});
