'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { takeNavDirection } from '@/lib/kiosk/nav-direction';

/**
 * Kiosk page content that slides in from the side the guest is travelling
 * towards (forward from the end, back from the start). A first load or a
 * refresh does not animate.
 */
export function KioskPage({ children }: { children: ReactNode }) {
  const [dir] = useState(takeNavDirection);
  // Marks the kiosk as interactive once this page (not just the shell) has
  // hydrated: the page streams in after the loading shell, and e2e tests wait
  // for this before typing or faking time.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.closest('.kiosk')?.setAttribute('data-hydrated', 'true');
  }, []);
  return (
    <div ref={ref} data-arrival={dir ? 'nav' : 'load'} className={`flex flex-1 flex-col ${dir ? `page-in-${dir}` : ''}`}>
      {children}
    </div>
  );
}
