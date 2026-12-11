'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { setLocale } from '@/lib/i18n/client';
import { kioskFetch } from '@/lib/kiosk/api';
import { useIdleTimer } from '@/lib/kiosk/use-idle-timer';
import { IdleWarning } from './IdleWarning';
import { TopBar } from './TopBar';

type BackHandler = (() => void) | null;
const BackContext = createContext<(handler: BackHandler) => void>(() => {});

/** Pages with a previous step register their Back handler; pass null to hide Back. */
export function useKioskBack(handler: BackHandler): void {
  const register = useContext(BackContext);
  useEffect(() => {
    register(handler);
    return () => register(null);
  }, [register, handler]);
}

/**
 * Ends the guest's kiosk session, resets the language to English and shows
 * Welcome, so the next guest never inherits the previous guest's session or
 * language. Used by idle expiry, Done, auto-return and "session ended".
 */
export function useReturnToWelcome(): () => void {
  const router = useRouter();
  return useCallback(() => {
    void kioskFetch('/api/kiosk/session', { method: 'DELETE', keepalive: true });
    setLocale('en');
    router.replace('/kiosk');
    router.refresh();
  }, [router]);
}

/**
 * Wraps every /kiosk route: top bar everywhere except Welcome, and the idle
 * timeout (also not on Welcome). On expiry: end the guest session, reset the
 * language to English and return to Welcome.
 */
export function KioskShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isWelcome = pathname === '/kiosk';
  const [onBack, setOnBack] = useState<BackHandler>(null);
  const register = useCallback((h: BackHandler) => setOnBack(() => h), []);

  const onExpire = useReturnToWelcome();
  const idle = useIdleTimer({ enabled: !isWelcome, onExpire });

  // Marks the shell as interactive (timers armed); e2e tests wait for this before faking time.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current?.setAttribute('data-hydrated', 'true');
  }, []);

  return (
    <BackContext.Provider value={register}>
      <div ref={rootRef} className="kiosk flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ps-[env(safe-area-inset-left)] pe-[env(safe-area-inset-right)]">
        {isWelcome ? null : <TopBar onBack={onBack ?? undefined} />}
        <main className="mx-auto flex w-full max-w-[68rem] flex-1 flex-col px-[clamp(1.5rem,4vw,3.5rem)] py-[clamp(1.5rem,3vw,3rem)]">
          {children}
        </main>
        <IdleWarning open={idle.warning} secondsLeft={idle.secondsLeft} onStillHere={idle.stillHere} />
      </div>
    </BackContext.Provider>
  );
}
