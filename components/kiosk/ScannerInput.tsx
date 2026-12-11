'use client';

import { useEffect, useRef } from 'react';
import { createBurstDetector } from '@/lib/kiosk/burst-detector';

/**
 * Captures keyboard-wedge scanner input anywhere on the page (fast keystrokes
 * ending in Enter). Listens in the capture phase so a scan typed into a
 * focused field doesn't submit that form.
 */
export function ScannerInput({ onScan }: { onScan: (token: string) => void }) {
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  });

  useEffect(() => {
    const detect = createBurstDetector();
    const onKeyDown = (e: KeyboardEvent) => {
      const token = detect(e.key, e.timeStamp);
      if (token) {
        e.preventDefault();
        e.stopPropagation();
        onScanRef.current(token);
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return null;
}
