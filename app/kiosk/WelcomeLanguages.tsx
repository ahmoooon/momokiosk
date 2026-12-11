'use client';

import { useRouter } from 'next/navigation';
import { LanguageGrid } from '@/components/kiosk/LanguageGrid';
import { setLocale } from '@/lib/i18n/client';

export function WelcomeLanguages({ label }: { label: string }) {
  const router = useRouter();
  return (
    <LanguageGrid
      label={label}
      onSelect={(l) => {
        setLocale(l);
        router.replace('/kiosk/home');
        router.refresh();
      }}
    />
  );
}
