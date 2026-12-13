import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { FALLBACK_MODEL, modelClient } from '../lib/ai/gemini.ts';
import { GLOSSARY } from '../lib/i18n/content-server.ts';
import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from '../lib/i18n/locales.ts';
import { markCurrent, runTranslate, type State, type TranslateModel } from '../lib/i18n/translate-messages.ts';

// npm run translate [-- --locale de] [-- --mark-current]
// Translates only new or changed English strings with Gemini's free backup model
// (M7 spec §5.3). --mark-current records the files as up to date, with no Gemini call.
const STATE = 'messages/.translate-state.json';
const file = (l: string) => `messages/${l}.json`;
const read = (l: string): object => (existsSync(file(l)) ? JSON.parse(readFileSync(file(l), 'utf8')) : {});
const write = (l: string, o: object) => writeFileSync(file(l), JSON.stringify(o, null, 2) + '\n', 'utf8');
const readState = (): State => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {});
const saveState = (s: State) => writeFileSync(STATE, JSON.stringify(s, null, 1) + '\n', 'utf8');

const args = process.argv.slice(2);
const only = args.includes('--locale') ? args[args.indexOf('--locale') + 1] : null;
if (only !== null && (!isLocale(only) || only === DEFAULT_LOCALE)) {
  console.error(`Unknown locale: ${only}`);
  process.exit(1);
}
const locales = (only ? [only] : LOCALES.filter((l) => l !== DEFAULT_LOCALE)) as Locale[];
const en = read(DEFAULT_LOCALE);

if (args.includes('--mark-current')) {
  const state = readState();
  for (const l of locales) state[l] = markCurrent(en, read(l));
  saveState(state);
  console.log(`Marked ${locales.length} locale files as current.`);
  process.exit(0);
}

const model: TranslateModel = async (items, locale) => {
  const reply = await modelClient()(FALLBACK_MODEL, [{ role: 'user', parts: [{ text: JSON.stringify(Object.fromEntries(items.map((i) => [i.key, i.text]))) }] }], {
    systemInstruction: [
      `Translate the values of this JSON object (UI strings of a hotel lobby kiosk in Kuala Lumpur) into the language with code "${locale}".`,
      'Reply with a JSON object with exactly the same keys. The key shows where the string appears; use it for context only.',
      'Keep ICU syntax exactly: {placeholders} unchanged, and plural/select blocks with this language’s plural categories and always "other".',
      `Never translate: ${GLOSSARY}, place and mall names, booking references. Keep Western digits. Short, plain, friendly wording.`,
    ].join(' '),
    responseMimeType: 'application/json',
    temperature: 0.2,
  });
  const text = (reply.content.parts ?? []).map((p) => p.text ?? '').join('');
  return JSON.parse(text) as Record<string, string>;
};

const report = await runTranslate({
  en,
  locales,
  read,
  write,
  readState,
  saveState,
  model,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  log: (line) => console.log(line),
});
for (const f of report.failed) console.log(`left in English: ${f.locale} ${f.key} (${f.reason})`);
console.log('Done. Run npm run check-messages.');
