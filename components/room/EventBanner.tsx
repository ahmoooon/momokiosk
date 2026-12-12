'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { bannerFor, pickBannerEvent } from '@/lib/rules/events';
import { KL_TZ } from '@/lib/time';

type BannerEvent = { id: string; title: string; startsAt: string; endsAt: string | null };

/**
 * "{title} starts in X h" for the next reminded event (M2 spec §6.4). Starts
 * from the server's clock (no hydration mismatch), then ticks every minute.
 */
export function EventBanner({ events, nowIso }: { events: BannerEvent[]; nowIso: string }) {
  const t = useTranslations('room.banner');
  const format = useFormatter();
  const [now, setNow] = useState(() => new Date(nowIso));
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const next = pickBannerEvent(events, now);
  const banner = next ? bannerFor(next, now) : null;
  if (!next || !banner) return null;

  const text =
    banner.kind === 'minutes'
      ? t('minutes', { title: next.title, minutes: banner.minutes })
      : banner.kind === 'hours'
        ? t('hours', { title: next.title, hours: banner.hours })
        : banner.kind === 'now'
          ? t('now', { title: next.title })
          : t('later', {
              title: next.title,
              when: format.dateTime(new Date(next.startsAt), { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: KL_TZ }),
            });
  return (
    <p data-testid="event-banner" className="rounded-tile border-3 border-ink bg-butter px-5 py-4 text-lg font-bold shadow-small">
      {text}
    </p>
  );
}
