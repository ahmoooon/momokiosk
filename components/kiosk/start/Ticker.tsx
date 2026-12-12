'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import styles from './start.module.css';

/** Real upcoming events rolling past; a tap pauses and resumes it (moving text must be stoppable). */
export function Ticker({ items }: { items: string[] }) {
  const t = useTranslations('kiosk.start');
  const [paused, setPaused] = useState(false);
  // Repeat short lists so one copy is wider than the screen, then double it for the seamless loop.
  const base = Array.from({ length: Math.max(1, Math.ceil(4 / items.length)) }, () => items).flat();
  const loop = [...base, ...base];
  return (
    <section aria-label={t('tickerLabel')} className={`${styles.tickWrap} ${styles.e}`} style={{ '--d': '360ms' } as React.CSSProperties}>
      <button
        type="button"
        aria-pressed={paused}
        aria-label={t('tickerPause')}
        onClick={() => setPaused((p) => !p)}
        className={styles.tick}
      >
        <span className={styles.roll} style={{ '--roll': `${Math.max(20, base.length * 9)}s` } as React.CSSProperties}>
          {loop.map((text, i) => (
            <span key={i} aria-hidden={i >= base.length ? true : undefined} className="contents">
              <span>{text}</span>
              <em aria-hidden="true">✦</em>
            </span>
          ))}
        </span>
      </button>
    </section>
  );
}
