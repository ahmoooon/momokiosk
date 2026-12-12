'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { setNavDirection } from '@/lib/kiosk/nav-direction';
import { useKioskBack } from '../KioskShell';

/** Shows the top-bar Back and returns to the screen the guest came from (Discover or Rides). */
export function BackToPrevious({ fallback }: { fallback: string }) {
  const router = useRouter();
  const back = useCallback(() => {
    setNavDirection('back');
    if (window.history.length > 1) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
  useKioskBack(back);
  return null;
}
