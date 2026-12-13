import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import en from '../../messages/en.json';
import { DEFAULT_LOCALE, LOCALE_COOKIE, STAFF_SURFACE_HEADER, isLocale, mergeMessages } from './locales.ts';

// No locale routing: the locale lives in the NEXT_LOCALE cookie. Missing keys
// (or a missing locale file — only en.json exists in M1) fall back to English.
export default getRequestConfig(async () => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  const staff = (await headers()).get(STAFF_SURFACE_HEADER) === '1';
  const locale = !staff && isLocale(value) ? value : DEFAULT_LOCALE;
  let messages: object = en;
  if (locale !== DEFAULT_LOCALE) {
    try {
      const translated = (await import(`../../messages/${locale}.json`)).default as object;
      messages = mergeMessages(en, translated);
    } catch {
      // Not translated yet: English.
    }
  }
  return { locale, messages: messages as typeof en, timeZone: 'Asia/Kuala_Lumpur' };
});
