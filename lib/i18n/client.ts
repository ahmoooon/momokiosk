import { LOCALE_COOKIE, type Locale } from './locales.ts';

/** Sets the locale cookie (1 year). Callers then call `router.refresh()`. */
export function setLocale(l: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(l)}; path=/; max-age=31536000; samesite=lax`;
}
