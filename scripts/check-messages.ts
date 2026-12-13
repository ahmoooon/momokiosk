import { existsSync, readFileSync } from 'node:fs';
import { checkLocale } from '../lib/i18n/check.ts';
import { DEFAULT_LOCALE, LOCALES } from '../lib/i18n/locales.ts';

// Checks every translated message file against English (M7 spec §5.1).
// Extra keys and broken messages fail; missing keys only warn (they show in English).
const read = (l: string) => JSON.parse(readFileSync(`messages/${l}.json`, 'utf8')) as object;
const en = read(DEFAULT_LOCALE);
let failed = false;
for (const locale of LOCALES) {
  if (locale === DEFAULT_LOCALE) continue;
  if (!existsSync(`messages/${locale}.json`)) {
    console.log(`${locale}: no file (English shown)`);
    continue;
  }
  const r = checkLocale(en, read(locale), locale);
  console.log(`${locale}: ${r.missing.length} missing, ${r.extra.length} extra, ${r.errors.length} errors`);
  for (const k of r.extra) console.log(`  extra ${k}`);
  for (const e of r.errors) console.log(`  ${e.reason} ${e.key}`);
  if (r.extra.length || r.errors.length) failed = true;
}
process.exit(failed ? 1 : 0);
