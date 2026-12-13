import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DirectorySource } from '../../lib/malls/directories.ts';
import { importDirectory, type ImportDeps } from '../../lib/malls/import.ts';
import type { DirectoryEntry } from '../../lib/malls/parsers.ts';

const fixture = (f: string) => readFileSync(new URL(`../fixtures/malls/${f}`, import.meta.url), 'utf8');
const pav: DirectorySource = { placeId: 'e2e-mall-x', name: 'X', url: 'https://example.test/shop/', parser: 'pavilion', minStores: 3 };

function deps(html: string | Error) {
  const saved: DirectoryEntry[][] = [];
  const errors: string[] = [];
  const d: ImportDeps = {
    fetchHtml: async () => {
      if (html instanceof Error) throw html;
      return html;
    },
    save: async (_src, entries) => {
      saved.push(entries);
      return entries.length;
    },
    saveError: async (_src, error) => {
      errors.push(error);
    },
  };
  return { d, saved, errors };
}

describe('importDirectory', () => {
  it('parses the page and saves the entries', async () => {
    const { d, saved, errors } = deps(fixture('pavilion.html'));
    expect(await importDirectory(pav, d)).toEqual({ ok: true, count: 4 });
    expect(saved[0].map((e) => e.name)).toContain('Prada');
    expect(errors).toEqual([]);
  });
  it('keeps the old snapshot when the page changed (too few entries)', async () => {
    const { d, saved, errors } = deps(fixture('broken.html'));
    expect(await importDirectory(pav, d)).toEqual({ ok: false, error: 'too_few', count: 0 });
    expect(saved).toHaveLength(0);
    expect(errors).toEqual(['too_few']);
  });
  it('records a fetch failure', async () => {
    const { d, saved, errors } = deps(new Error('timeout'));
    expect(await importDirectory(pav, d)).toEqual({ ok: false, error: 'fetch_failed', count: 0 });
    expect(saved).toHaveLength(0);
    expect(errors).toEqual(['fetch_failed']);
  });
  it('uses the TRX reader for a TRX source', async () => {
    const { d } = deps(fixture('trx.html'));
    expect(await importDirectory({ ...pav, parser: 'trx' }, d)).toEqual({ ok: true, count: 4 });
  });
});
