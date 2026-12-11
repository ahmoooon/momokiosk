'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { IDLE_COUNTDOWN_MS, IDLE_WARNING_AFTER_MS } from './config.ts';

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
const COUNTDOWN_SEC = Math.ceil(IDLE_COUNTDOWN_MS / 1000);

/**
 * Any touch/key restarts the idle clock. After IDLE_WARNING_AFTER_MS a warning
 * opens with a countdown; only "I'm still here" dismisses it. When the
 * countdown ends, onExpire runs. Uses one-shot timeouts for the deadlines so a
 * frozen tab or a fast-forwarded clock still expires on time.
 */
export function useIdleTimer(opts: { enabled: boolean; onExpire: () => void }): {
  warning: boolean;
  secondsLeft: number;
  stillHere: () => void;
} {
  const { enabled, onExpire } = opts;
  const [warning, setWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SEC);
  const onExpireRef = useRef(onExpire);
  const warningRef = useRef(false);
  const timers = useRef<{ warn?: number; expire?: number; tick?: number }>({});

  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  const clearAll = useCallback(() => {
    const t = timers.current;
    window.clearTimeout(t.warn);
    window.clearTimeout(t.expire);
    window.clearInterval(t.tick);
    timers.current = {};
  }, []);

  const startWarning = useCallback(() => {
    warningRef.current = true;
    setWarning(true);
    setSecondsLeft(COUNTDOWN_SEC);
    const deadline = Date.now() + IDLE_COUNTDOWN_MS;
    timers.current.tick = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 250);
    timers.current.expire = window.setTimeout(() => {
      clearAll();
      warningRef.current = false;
      setWarning(false);
      onExpireRef.current();
    }, IDLE_COUNTDOWN_MS);
  }, [clearAll]);

  const schedule = useCallback(() => {
    clearAll();
    timers.current.warn = window.setTimeout(startWarning, IDLE_WARNING_AFTER_MS);
  }, [clearAll, startWarning]);

  useEffect(() => {
    if (!enabled) return;
    schedule();
    const onActivity = () => {
      if (!warningRef.current) schedule();
    };
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, onActivity, { passive: true });
    return () => {
      clearAll();
      warningRef.current = false;
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, onActivity);
    };
  }, [enabled, schedule, clearAll]);

  const stillHere = useCallback(() => {
    warningRef.current = false;
    setWarning(false);
    schedule();
  }, [schedule]);

  return { warning: enabled && warning, secondsLeft, stillHere };
}
