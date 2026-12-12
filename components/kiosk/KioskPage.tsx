import { ViewTransition, type ReactNode } from 'react';

const SLIDES = { 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' };

/**
 * Kiosk page content that slides in the direction of travel when a navigation
 * carries a `nav-forward` or `nav-back` type; anything else (refreshes,
 * Suspense reveals) does not animate. Wrap in each page, not the layout.
 */
export function KioskPage({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={SLIDES} exit={SLIDES} default="none">
      {children}
    </ViewTransition>
  );
}
