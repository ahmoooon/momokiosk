'use client';

import { useState, type ReactNode } from 'react';
import { takeNavDirection } from '@/lib/kiosk/nav-direction';

/**
 * Kiosk page content that slides in from the side the guest is travelling
 * towards (forward from the end, back from the start). A first load or a
 * refresh does not animate.
 */
export function KioskPage({ children }: { children: ReactNode }) {
  const [dir] = useState(takeNavDirection);
  return <div className={`flex flex-1 flex-col ${dir ? `page-in-${dir}` : ''}`}>{children}</div>;
}
