import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { directorySources } from '../../lib/malls/directories.ts';
import { parsePavilion, parseTrx } from '../../lib/malls/parsers.ts';

const fixture = (f: string) => readFileSync(new URL(`../fixtures/malls/${f}`, import.meta.url), 'utf8');

describe('parsePavilion', () => {
  it('reads each store heading and its lot', () => {
    const entries = parsePavilion(fixture('pavilion.html'));
    expect(entries).toHaveLength(4);
    expect(entries).toContainEqual({
      name: 'Prada',
      lot: 'Lot 2.22.00 & 3.24.00, Level 2 & 3, Couture Pavilion',
      category: null,
      detailUrl: 'https://www.pavilion-kl.com/store/prada/',
    });
    expect(entries.map((e) => e.name)).toContain('Kiehl’s');
  });
  it('finds nothing on a changed page', () => {
    expect(parsePavilion(fixture('broken.html'))).toEqual([]);
  });
});

describe('parseTrx', () => {
  it('reads the embedded directory entries', () => {
    const entries = parseTrx(fixture('trx.html'));
    expect(entries).toHaveLength(4);
    expect(entries).toContainEqual({
      name: 'Prada',
      lot: 'G.55.0',
      category: 'Luxury Fashion & Accessories',
      detailUrl: 'https://www.theexchange.my/dine/directory/prada/',
    });
    expect(entries.map((e) => e.name)).toContain('Bath & Body Works');
  });
  it('finds nothing on a changed page', () => {
    expect(parseTrx(fixture('broken.html'))).toEqual([]);
  });
});

describe('directorySources', () => {
  it('lists Pavilion and TRX, plus two test sources in fake mode', () => {
    expect(directorySources(false).map((s) => s.placeId)).toEqual(['ChIJm1A1iSw2zDERtJ-nsFBslu0', 'ChIJP3e35y82zDERtMlTjdDsXTg']);
    expect(directorySources(false).every((s) => s.minStores === 200)).toBe(true);
    expect(directorySources(true).map((s) => s.placeId)).toEqual([
      'ChIJm1A1iSw2zDERtJ-nsFBslu0',
      'ChIJP3e35y82zDERtMlTjdDsXTg',
      'e2e-mall-import',
      'e2e-mall-broken',
    ]);
  });
});
