'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};

/** A slim notice while the device has no connection. There is no offline mode (deviation 3). */
export function OfflineBanner() {
  const t = useTranslations('kiosk');
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <p role="status" className="bg-ink px-6 py-3 text-center text-kiosk-small font-bold text-cream">
      {t('offline')}
    </p>
  );
}
