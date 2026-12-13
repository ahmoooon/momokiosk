import { LOCALES, type Locale } from './locales.ts';

/**
 * Checks a translated message file against English (M7 spec §5.1): same keys,
 * every ICU message parses, the same placeholders, and plural/select blocks
 * that use only the language's own plural categories and always have `other`.
 * A small ICU reader, so no parser dependency is needed.
 */

const intlLocale = (l: Locale) => (l === 'zh-Hans' || l === 'zh-Hant' ? 'zh' : l);

/** Plural categories per locale, from the runtime's CLDR data. */
export const PLURAL_CATEGORIES = Object.fromEntries(
  LOCALES.map((l) => [l, [...new Intl.PluralRules(intlLocale(l)).resolvedOptions().pluralCategories] as string[]]),
) as Record<Locale, string[]>;

type Block = { kind: 'plural' | 'select'; keys: string[] };
type Parsed = { args: Set<string>; blocks: Block[] };

class SyntaxErr extends Error {}

/** Parses an ICU message far enough to know its arguments and plural/select keys. */
export function parseMessage(src: string): Parsed {
  const args = new Set<string>();
  const blocks: Block[] = [];
  let i = 0;

  const ws = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };
  const ident = () => {
    const start = i;
    while (i < src.length && /[^\s{},]/.test(src[i])) i++;
    if (i === start) throw new SyntaxErr('name');
    return src.slice(start, i);
  };

  // Reads text until a closing `}` at this depth (or the end when top level).
  const message = (inner: boolean): void => {
    while (i < src.length) {
      const c = src[i];
      if (c === "'") {
        if (src[i + 1] === "'") i += 2;
        else if (/[{}#|]/.test(src[i + 1] ?? '')) {
          const end = src.indexOf("'", i + 1);
          if (end === -1) throw new SyntaxErr('quote');
          i = end + 1;
        } else i++;
      } else if (c === '{') {
        i++;
        argument();
      } else if (c === '}') {
        if (!inner) throw new SyntaxErr('stray }');
        return;
      } else i++;
    }
    if (inner) throw new SyntaxErr('unclosed');
  };

  const argument = (): void => {
    ws();
    const name = ident();
    args.add(name);
    ws();
    if (src[i] === '}') {
      i++;
      return;
    }
    if (src[i] !== ',') throw new SyntaxErr('expected ,');
    i++;
    ws();
    const type = ident();
    ws();
    if (type === 'plural' || type === 'select' || type === 'selectordinal') {
      if (src[i] !== ',') throw new SyntaxErr('expected ,');
      i++;
      const keys: string[] = [];
      for (;;) {
        ws();
        if (src[i] === '}') {
          i++;
          break;
        }
        const key = ident();
        if (key.startsWith('offset:')) continue;
        ws();
        if (src[i] !== '{') throw new SyntaxErr('expected {');
        i++;
        message(true);
        i++; // the closing }
        keys.push(key);
      }
      if (keys.length === 0) throw new SyntaxErr('no options');
      blocks.push({ kind: type === 'select' ? 'select' : 'plural', keys });
      return;
    }
    // number, date, time with an optional style: skip to the closing brace.
    let depth = 0;
    while (i < src.length) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') {
        if (depth === 0) {
          i++;
          return;
        }
        depth--;
      }
      i++;
    }
    throw new SyntaxErr('unclosed argument');
  };

  message(false);
  return { args, blocks };
}

type Tree = { [k: string]: unknown };
const isTree = (v: unknown): v is Tree => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Dotted keys to strings; list items get their index (`kiosk.ask.samples.0`). */
function flatten(obj: unknown, prefix = '', out = new Map<string, string>()): Map<string, string> {
  const entries = Array.isArray(obj) ? obj.map((v, i) => [String(i), v] as const) : isTree(obj) ? Object.entries(obj) : [];
  for (const [k, v] of entries) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.set(key, v);
    else flatten(v, key, out);
  }
  return out;
}

/** Staff pages stay in English (M7 spec §2): their keys are left out of every translation. */
export const ENGLISH_ONLY = ['staff.'] as const;
export const isEnglishOnly = (key: string) => ENGLISH_ONLY.some((p) => key.startsWith(p));

export type CheckResult = { missing: string[]; extra: string[]; errors: { key: string; reason: string }[] };

/** Why `tr` (a translation of `en`) is not safe to ship, or null when it is. */
export function checkMessage(en: string, tr: string, locale: Locale): string | null {
  let a: Parsed;
  let b: Parsed;
  try {
    a = parseMessage(en);
    b = parseMessage(tr);
  } catch {
    return 'syntax';
  }
  if (a.args.size !== b.args.size || [...a.args].some((x) => !b.args.has(x))) return 'placeholders';
  const allowed = new Set(PLURAL_CATEGORIES[locale]);
  for (const block of b.blocks) {
    if (!block.keys.includes('other')) return block.kind;
    if (block.kind === 'plural' && block.keys.some((k) => !/^=\d+$/.test(k) && !allowed.has(k))) return 'plural';
  }
  return null;
}

export function checkLocale(en: object, tr: object, locale: Locale): CheckResult {
  const e = flatten(en);
  const t = flatten(tr);
  const missing = [...e.keys()].filter((k) => !t.has(k) && !isEnglishOnly(k));
  const extra = [...t.keys()].filter((k) => !e.has(k) || isEnglishOnly(k));
  const errors: CheckResult['errors'] = [];
  for (const [key, text] of t) {
    const source = e.get(key);
    if (source === undefined) continue;
    const reason = checkMessage(source, text, locale);
    if (reason) errors.push({ key, reason });
  }
  return { missing, extra, errors };
}

export { flatten as flattenMessages };
