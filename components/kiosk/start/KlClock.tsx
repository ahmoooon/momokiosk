'use client';

import { useLocale } from 'next-intl';
import { useEffect, useState } from 'react';
import { KL_TZ } from '@/lib/time';

const format = (locale: string, at: number) =>
  new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: KL_TZ }).format(at);

/** Kuala Lumpur time, refreshed every 15 s. */
export function KlClock() {
  const locale = useLocale();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <time suppressHydrationWarning className="tabular-nums">
      {format(locale, now)}
    </time>
  );
}
