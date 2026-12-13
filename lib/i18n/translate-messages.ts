import { createHash } from 'node:crypto';
import { checkMessage, flattenMessages, isEnglishOnly } from './check.ts';
import type { Locale } from './locales.ts';

/**
 * `npm run translate` (M7 spec §5.3): translates only English strings that are
 * new or changed since the last run, in chunks, one request every 5 s, saving
 * after each chunk so an interrupted run picks up where it stopped. A string
 * that fails the checks twice is left out (it shows in English) and reported.
 */
export type Item = { key: string; text: string };
export type TranslateModel = (items: Item[], locale: Locale) => Promise<Record<string, string>>;
export type State = Record<string, Record<string, string>>;

export const REQUEST_GAP_MS = 5000;
export const CHUNK_SIZE = 60;

export const textHash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export function planChunks(en: object, tr: object, state: Record<string, string>, size = CHUNK_SIZE): Item[][] {
  const have = flattenMessages(tr);
  const todo = [...flattenMessages(en)].filter(([k, v]) => !isEnglishOnly(k) && (!have.has(k) || state[k] !== textHash(v))).map(([key, text]) => ({ key, text }));
  const chunks: Item[][] = [];
  for (let i = 0; i < todo.length; i += size) chunks.push(todo.slice(i, i + size));
  return chunks;
}

/** State for a file already up to date: every key it has, against today's English. */
export function markCurrent(en: object, tr: object): Record<string, string> {
  const e = flattenMessages(en);
  return Object.fromEntries([...flattenMessages(tr).keys()].filter((k) => e.has(k)).map((k) => [k, textHash(e.get(k)!)]));
}

type Tree = { [k: string]: unknown };
function setPath(obj: Tree, key: string, value: string): void {
  const parts = key.split('.');
  let node = obj;
  parts.slice(0, -1).forEach((p, i) => {
    // A numeric next part means a list (`kiosk.ask.samples.0`).
    if (typeof node[p] !== 'object' || node[p] === null) node[p] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    node = node[p] as Tree;
  });
  node[parts.at(-1)!] = value;
}

export type TranslateDeps = {
  en: object;
  locales: readonly Locale[];
  read(locale: Locale): object;
  write(locale: Locale, messages: object): void;
  readState(): State;
  saveState(state: State): void;
  model: TranslateModel;
  sleep(ms: number): Promise<void>;
  chunkSize?: number;
  log(line: string): void;
};

export async function runTranslate(d: TranslateDeps): Promise<{ failed: { locale: Locale; key: string; reason: string }[] }> {
  const failed: { locale: Locale; key: string; reason: string }[] = [];
  let requests = 0;
  const ask = async (items: Item[], locale: Locale) => {
    if (requests++ > 0) await d.sleep(REQUEST_GAP_MS);
    return d.model(items, locale);
  };
  for (const locale of d.locales) {
    const state = d.readState();
    const tr = d.read(locale) as Tree;
    const chunks = planChunks(d.en, tr, state[locale] ?? {}, d.chunkSize ?? CHUNK_SIZE);
    d.log(`${locale}: ${chunks.reduce((n, c) => n + c.length, 0)} strings in ${chunks.length} chunks`);
    for (const chunk of chunks) {
      const check = (got: Record<string, string>, items: Item[]) =>
        items.map((i) => ({ item: i, value: got[i.key], reason: typeof got[i.key] === 'string' && got[i.key].trim() ? checkMessage(i.text, got[i.key], locale) : 'empty' }));
      let results = check(await ask(chunk, locale), chunk);
      const bad = results.filter((r) => r.reason);
      if (bad.length) {
        const again = check(await ask(bad.map((r) => r.item), locale), bad.map((r) => r.item));
        results = results.map((r) => again.find((a) => a.item.key === r.item.key) ?? r);
      }
      const s = (state[locale] ??= {});
      for (const r of results) {
        if (r.reason) failed.push({ locale, key: r.item.key, reason: r.reason });
        else {
          setPath(tr, r.item.key, r.value);
          s[r.item.key] = textHash(r.item.text);
        }
      }
      d.write(locale, tr);
      d.saveState(state);
    }
  }
  return { failed };
}
