import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PHOTOS } from '../../lib/photos.ts';

const entries = Object.entries(PHOTOS);

describe('licensed stand-in photos', () => {
  it('lists the six approved photos', () => expect(entries).toHaveLength(6));

  it.each(entries)('%s exists on disk at both widths', (_key, p) => {
    expect(existsSync(join('public', p.src960))).toBe(true);
    expect(existsSync(join('public', p.src500))).toBe(true);
  });

  it.each(entries)('%s has an author, an allowed licence and a source', (_key, p) => {
    expect(p.author.trim()).not.toBe('');
    expect(['CC0', 'CC BY 4.0', 'CC BY-SA 4.0']).toContain(p.licence);
    expect(p.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    if (p.licence !== 'CC0') expect(p.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\/licenses\//);
  });

  it('never uses the unlicensed bedroom photo', () => {
    expect(JSON.stringify(PHOTOS)).not.toContain('m61856012');
  });
});
