import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { saveDirectory, saveImportError } from '../db/malls.ts';
import type { DirectorySource } from './directories.ts';
import { parsePavilion, parseTrx, type DirectoryEntry } from './parsers.ts';

/**
 * Imports one official mall directory as a dated snapshot (M6 spec §5.7).
 * Used by `scripts/import-malls.ts` and the staff Re-import button. A page that
 * can't be fetched, or yields fewer stores than the source's minimum (the site
 * changed), fails and keeps the previous snapshot.
 */
export type ImportError = 'fetch_failed' | 'too_few';
export type ImportResult = { ok: true; count: number } | { ok: false; error: ImportError; count: number };
export type ImportDeps = {
  fetchHtml(url: string): Promise<string>;
  save(src: DirectorySource, entries: DirectoryEntry[]): Promise<number>;
  saveError(src: DirectorySource, error: ImportError): Promise<void>;
};

const PARSERS = { pavilion: parsePavilion, trx: parseTrx } as const;
export const FETCH_TIMEOUT_MS = 15_000;

export async function importDirectory(src: DirectorySource, deps: ImportDeps): Promise<ImportResult> {
  let html: string;
  try {
    html = await deps.fetchHtml(src.url);
  } catch (e) {
    console.error(`mall import fetch failed (${src.name}):`, (e as Error).message);
    await deps.saveError(src, 'fetch_failed');
    return { ok: false, error: 'fetch_failed', count: 0 };
  }
  const entries = PARSERS[src.parser](html);
  if (entries.length < src.minStores) {
    await deps.saveError(src, 'too_few');
    return { ok: false, error: 'too_few', count: entries.length };
  }
  return { ok: true, count: await deps.save(src, entries) };
}

/** `fixture:<file>` (test-only sources) reads tests/fixtures/malls; anything else is fetched. */
async function fetchHtml(url: string): Promise<string> {
  if (url.startsWith('fixture:')) {
    const file = path.basename(url.slice('fixture:'.length));
    return readFile(path.join(process.cwd(), 'tests', 'fixtures', 'malls', file), 'utf8');
  }
  const res = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; MoMoAccessDemo)', accept: 'text/html' },
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export function defaultDeps(): ImportDeps {
  return { fetchHtml, save: saveDirectory, saveError: saveImportError };
}
