'use client';

import { useEffect, useState } from 'react';
import styles from './start.module.css';

/** Shows the first sample question, then types them in turn. Reduced motion: the first question stays, no cursor (CSS). */
export function AskBubble({ samples }: { samples: string[] }) {
  const [text, setText] = useState(samples[0] ?? '');
  // A live refresh re-sends an equal array; restart only when the questions change.
  const key = samples.join('|');

  useEffect(() => {
    const list = key.split('|').filter(Boolean);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || list.length === 0) return;
    let i = 0;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const q = list[i];
      if (n <= q.length) {
        setText(q.slice(0, n));
        n += 1;
        timer = setTimeout(step, 55);
      } else {
        timer = setTimeout(() => {
          i = (i + 1) % list.length;
          n = 0;
          step();
        }, 2400);
      }
    };
    timer = setTimeout(step, 1800);
    return () => clearTimeout(timer);
  }, [key]);

  return (
    <span className={styles.bub} aria-hidden="true">
      {text}
      <span className={styles.cur} />
    </span>
  );
}
