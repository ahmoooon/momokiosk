'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CHANGED_EVENT } from '@/lib/realtime/channels';
import { getRealtimeClient } from '@/lib/realtime/client';
import { debounce } from '@/lib/realtime/debounce';

const SUBSCRIBE_TIMEOUT_MS = 10_000;
const BURST_MS = 300;

/**
 * Re-renders the page from the server when the database pings `topic`
 * (M2 spec §6.4–6.5). Bursts collapse into one refresh. Realtime can drop a
 * ping even while connected (seen in testing), so the page also refreshes
 * every `safetyMs` while visible: a missed update shows up within that time.
 * When the channel isn't live it says so; refreshes whenever the tab becomes visible.
 */
export function LiveRefresh({ topic, safetyMs = 20_000 }: { topic: string; safetyMs?: number }) {
  const router = useRouter();
  const t = useTranslations('room.live');
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let alive = true;
    const client = getRealtimeClient();
    const refresh = debounce(() => router.refresh(), BURST_MS);
    const pause = () => {
      if (alive) setPaused(true);
    };
    const giveUp = window.setTimeout(pause, SUBSCRIBE_TIMEOUT_MS);
    const safety = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh.call();
    }, safetyMs);

    const channel = client
      .channel(topic, { config: { private: false } })
      .on('broadcast', { event: CHANGED_EVENT }, () => refresh.call())
      .subscribe((status) => {
        if (!alive) return;
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(giveUp);
          setPaused(false);
          refresh.call(); // catch anything that changed before we were listening
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          pause();
        }
      });

    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh.call();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      alive = false;
      window.clearTimeout(giveUp);
      window.clearInterval(safety);
      refresh.cancel();
      document.removeEventListener('visibilitychange', onVisible);
      void client.removeChannel(channel);
    };
  }, [topic, safetyMs, router]);

  return paused ? (
    <p data-testid="live-status" role="status" className="self-start rounded-full border-2 border-peach bg-white px-3 py-1 text-sm text-ink">
      {t('paused')}
    </p>
  ) : null;
}
