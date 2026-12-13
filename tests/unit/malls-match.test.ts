import { describe, expect, it } from 'vitest';
import { containsWords, joinDirectory, normaliseName } from '../../lib/malls/match.ts';

describe('normaliseName', () => {
  it('lower-cases, strips accents, spells & and drops punctuation', () => {
    expect(normaliseName('  Chloé & Co. ')).toBe('chloe and co');
    expect(normaliseName('Kiehl’s')).toBe('kiehl s');
    expect(normaliseName('.*')).toBe('');
  });
});

describe('containsWords', () => {
  it('matches whole consecutive words only', () => {
    expect(containsWords('Prada Beauty Pavilion Kuala Lumpur', 'prada beauty')).toBe(true);
    expect(containsWords('Prada Malaysia Kuala Lumpur Pavilion', 'PRADA')).toBe(true);
    expect(containsWords('Pradaxx Store', 'prada')).toBe(false);
    expect(containsWords('Beauty by Prada', 'prada beauty')).toBe(false);
  });
  it('handles symbols without throwing', () => {
    expect(containsWords('H&M Pavilion', 'h&m')).toBe(true);
    expect(containsWords('C++ Lab', 'c++')).toBe(true);
    expect(containsWords('anything', '.*')).toBe(false);
    expect(containsWords('anything', '   ')).toBe(false);
    expect(containsWords('Chloé Boutique', 'chloe')).toBe(true);
  });
});

describe('joinDirectory', () => {
  it('picks the longest unused entry, each entry once', () => {
    const prada = { name: 'Prada' };
    const beauty = { name: 'Prada Beauty' };
    const used = new Set<{ name: string }>();
    expect(joinDirectory('Prada Beauty Pavilion Kuala Lumpur', [prada, beauty], used)).toBe(beauty);
    expect(joinDirectory('Prada Malaysia Kuala Lumpur Pavilion', [prada, beauty], used)).toBe(prada);
    expect(joinDirectory('Prada Another', [prada, beauty], used)).toBeNull();
  });
});
