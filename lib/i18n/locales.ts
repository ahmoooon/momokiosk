/** The 16 kiosk languages (brief). Endonyms are the only UI text not in messages/. */
export const LOCALES = [
  'en', 'ms', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'th', 'id',
  'ar', 'fr', 'de', 'es', 'ta', 'hi', 'vi', 'ru',
] as const;

export type Locale = (typeof LOCALES)[number];

export const LOCALE_META: Record<Locale, { endonym: string; dir: 'ltr' | 'rtl' }> = {
  en: { endonym: 'English', dir: 'ltr' },
  ms: { endonym: 'Bahasa Melayu', dir: 'ltr' },
  'zh-Hans': { endonym: '简体中文', dir: 'ltr' },
  'zh-Hant': { endonym: '繁體中文', dir: 'ltr' },
  ja: { endonym: '日本語', dir: 'ltr' },
  ko: { endonym: '한국어', dir: 'ltr' },
  th: { endonym: 'ไทย', dir: 'ltr' },
  id: { endonym: 'Bahasa Indonesia', dir: 'ltr' },
  ar: { endonym: 'العربية', dir: 'rtl' },
  fr: { endonym: 'Français', dir: 'ltr' },
  de: { endonym: 'Deutsch', dir: 'ltr' },
  es: { endonym: 'Español', dir: 'ltr' },
  ta: { endonym: 'தமிழ்', dir: 'ltr' },
  hi: { endonym: 'हिन्दी', dir: 'ltr' },
  vi: { endonym: 'Tiếng Việt', dir: 'ltr' },
  ru: { endonym: 'Русский', dir: 'ltr' },
};

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'NEXT_LOCALE';

export function isLocale(x: unknown): x is Locale {
  return typeof x === 'string' && (LOCALES as readonly string[]).includes(x);
}

type Tree = { [key: string]: unknown };
const isTree = (v: unknown): v is Tree => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Deep merge; override wins. Used so a missing translation falls back to English. */
export function mergeMessages(base: object, override: object): object {
  const out: Tree = { ...(base as Tree) };
  for (const [key, value] of Object.entries(override as Tree)) {
    out[key] = isTree(value) && isTree(out[key]) ? mergeMessages(out[key] as Tree, value) : value;
  }
  return out;
}

/** Set by proxy.ts on /staff requests: staff pages are English-only. */
export const STAFF_SURFACE_HEADER = 'x-momo-staff';
