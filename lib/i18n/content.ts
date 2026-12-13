import { createHash } from 'node:crypto';
import type { Locale } from './locales.ts';

/**
 * Staff-entered text (menu, events, promotion) in the guest's language (M7 spec §5.2).
 * Per text: a cached translation of the same English → the bundled translation
 * of the published menu and sample events → one Gemini request for everything
 * still missing → English. Gemini output that doesn't line up stays English.
 */
export type ContentTable = 'menu_items' | 'events' | 'big_buns_settings';
export type ContentField = { table: ContentTable; id: string; field: string; text: string };
export type CacheRow = ContentField & { locale: Locale; translated: string; hash: string };
export type ContentDeps = {
  readCache(fields: ContentField[], locale: Locale): Promise<CacheRow[]>;
  writeCache(rows: CacheRow[]): Promise<void>;
  bundled(locale: Locale): Promise<Record<string, string>>;
  model(texts: string[], locale: Locale): Promise<string[]>;
  /** The shared translation limit (protects Ask MoMo's Gemini allowance). */
  allow(): Promise<boolean>;
  timeoutMs: number;
};

export const CONTENT_TIMEOUT_MS = 4000;

export const sourceHash = (text: string) => createHash('sha256').update(text).digest('hex');
export const contentKey = (f: Pick<ContentField, 'table' | 'id' | 'field'>) => `${f.table}:${f.id}:${f.field}`;

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T | 'timeout'> =>
  Promise.race([p, new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), ms))]);

export async function translateContent(fields: ContentField[], locale: Locale, deps: ContentDeps): Promise<Map<string, string>> {
  const out = new Map(fields.map((f) => [contentKey(f), f.text]));
  const todo = fields.filter((f) => f.text.trim() !== '');
  if (locale === 'en' || todo.length === 0) return out;

  const cached = new Map((await deps.readCache(todo, locale).catch(() => [])).map((r) => [contentKey(r), r]));
  const bundled = await deps.bundled(locale).catch(() => ({}) as Record<string, string>);
  const missing: ContentField[] = [];
  for (const f of todo) {
    const hit = cached.get(contentKey(f));
    if (hit && hit.hash === sourceHash(f.text)) out.set(contentKey(f), hit.translated);
    else if (bundled[f.text]) out.set(contentKey(f), bundled[f.text]);
    else missing.push(f);
  }
  if (missing.length === 0) return out;

  const texts = [...new Set(missing.map((f) => f.text))];
  if (!(await deps.allow().catch(() => false))) return out;

  // A late answer still fills the cache for the next guest, if the server is still running.
  const answer = deps.model(texts, locale).then(
    async (got) => {
      if (!Array.isArray(got) || got.length !== texts.length) return null;
      const byText = new Map<string, string>();
      texts.forEach((t, i) => {
        const v = typeof got[i] === 'string' ? got[i].trim() : '';
        if (v) byText.set(t, v);
      });
      const rows = missing
        .filter((f) => byText.has(f.text))
        .map((f): CacheRow => ({ ...f, locale, translated: byText.get(f.text)!, hash: sourceHash(f.text) }));
      if (rows.length) await deps.writeCache(rows).catch((e) => console.error('translation cache write failed:', (e as Error).message));
      return byText;
    },
    (e) => {
      console.error('content translation failed:', (e as Error).message?.slice(0, 120));
      return null;
    },
  );
  const result = await withTimeout(answer, deps.timeoutMs);
  if (result === 'timeout' || result === null) return out;
  for (const f of missing) {
    const t = result.get(f.text);
    if (t) out.set(contentKey(f), t);
  }
  return out;
}
