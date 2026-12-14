'use client';

import { useLocale } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import type { KioskSessionState } from '@/app/api/kiosk/session/route';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setLocale } from '@/lib/i18n/client';
import { kioskFetch } from '@/lib/kiosk/api';
import { useIdleTimer } from '@/lib/kiosk/use-idle-timer';
import { IdleWarning } from './IdleWarning';
import { OfflineBanner } from './OfflineBanner';
import { TopBar } from './TopBar';

type BackHandler = (() => void) | null;
const BackContext = createContext<(handler: BackHandler) => void>(() => {});
/** A spot in the top bar, beside the language pill, that a page can portal into (the Big Buns basket). */
const TopBarSlotContext = createContext<HTMLElement | null>(null);

export function useTopBarSlot(): HTMLElement | null {
  return useContext(TopBarSlotContext);
}

/** The verified in-stay guest on this kiosk (M2 spec §6.1), shown as the top-bar chip. */
export type KioskGuest = { roomNumber: string; firstName: string; roomUrl: string };
/** `ready` turns true once the first session check has answered, so pages don't flash a scan step. */
type GuestState = { guest: KioskGuest | null; ready: boolean; refresh: () => Promise<void>; end: () => void };
const endSession = () => kioskFetch('/api/kiosk/session', { method: 'DELETE', keepalive: true });
const GuestContext = createContext<GuestState>({
  guest: null,
  ready: false,
  refresh: async () => {},
  end: () => void endSession(),
});

async function loadGuest(pendingEnd: Promise<unknown> | null): Promise<KioskGuest | null> {
  if (pendingEnd) await pendingEnd;
  const res = await kioskFetch<KioskSessionState>('/api/kiosk/session');
  return res.ok && res.data.verified ? { roomNumber: res.data.roomNumber, firstName: res.data.firstName, roomUrl: res.data.roomUrl } : null;
}

/** Verified-guest state: `refresh` after a successful verify; `end` signs the guest out at once. */
export function useKioskGuest(): GuestState {
  return useContext(GuestContext);
}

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
  const { end } = useContext(GuestContext);
  return useCallback(() => {
    end();
    setLocale('en');
    // A reset for the next guest: no slide, so the start screen plays its entrance.
    router.replace('/kiosk');
    router.refresh();
  }, [router, end]);
}

/**
 * Wraps every /kiosk route: the top bar on every screen but the start screen,
 * and the idle timeout. The start screen only times out when a guest left it
 * in another language. On expiry: end the guest session, reset the language
 * to English and return to the start screen.
 */
export function KioskShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isStart = pathname === '/kiosk';
  const locale = useLocale();
  const [onBack, setOnBack] = useState<BackHandler>(null);
  const register = useCallback((h: BackHandler) => setOnBack(() => h), []);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  const router = useRouter();
  const [guest, setGuest] = useState<KioskGuest | null>(null);
  const [ready, setReady] = useState(false);
  // A sign-out still in flight must land before we ask again, or the chip could come back.
  const pendingEnd = useRef<Promise<unknown> | null>(null);
  const refresh = useCallback(async () => setGuest(await loadGuest(pendingEnd.current)), []);
  const end = useCallback(() => {
    setGuest(null);
    const p = endSession();
    pendingEnd.current = p;
    void p.finally(() => {
      if (pendingEnd.current === p) pendingEnd.current = null;
    });
  }, []);
  useEffect(() => {
    if (isStart) return;
    let current = true;
    void loadGuest(pendingEnd.current).then((g) => {
      if (!current) return;
      setGuest(g);
      setReady(true);
    });
    return () => {
      current = false;
    };
  }, [pathname, isStart]);
  const guestState = useMemo(() => ({ guest, ready, refresh, end }), [guest, ready, refresh, end]);

  const onExpire = useCallback(() => {
    end();
    setLocale('en');
    router.replace('/kiosk');
    router.refresh();
  }, [end, router]);
  const idle = useIdleTimer({ enabled: !isStart || locale !== 'en', onExpire });

  return (
    <GuestContext.Provider value={guestState}>
      <BackContext.Provider value={register}>
        <TopBarSlotContext.Provider value={slot}>
        <div className="kiosk flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ps-[env(safe-area-inset-left)] pe-[env(safe-area-inset-right)]">
          {isStart ? null : (
            <TopBar
              onBack={onBack ?? undefined}
              guest={guest}
              onEndGuest={() => {
                end();
                router.push('/kiosk');
              }}
              onHome={end}
              slotRef={setSlot}
            />
          )}
          <OfflineBanner />
          {isStart ? (
            children
          ) : (
            <main className="mx-auto flex w-full max-w-[68rem] flex-1 flex-col px-[clamp(1.5rem,4vw,3.5rem)] py-[clamp(1.25rem,2.5vw,2.5rem)]">
              {children}
            </main>
          )}
          <IdleWarning open={idle.warning} secondsLeft={idle.secondsLeft} onStillHere={idle.stillHere} />
        </div>
        </TopBarSlotContext.Provider>
      </BackContext.Provider>
    </GuestContext.Provider>
  );
}
