import { createTranslator } from 'next-intl';
import en from '../../messages/en.json';
import { DEFAULT_LOCALE, isLocale, mergeMessages, type Locale } from '../i18n/locales.ts';

/** A translator for a guest's stored language (falls back to English). */
export async function translatorFor(locale: string) {
  const l: Locale = isLocale(locale) ? locale : DEFAULT_LOCALE;
  let messages: typeof en = en;
  if (l !== DEFAULT_LOCALE) {
    try {
      messages = mergeMessages(en, (await import(`../../messages/${l}.json`)).default as object) as typeof en;
    } catch {
      // English.
    }
  }
  return { t: createTranslator({ locale: l, messages }), locale: l };
}
export type NotifyT = Awaited<ReturnType<typeof translatorFor>>['t'];
