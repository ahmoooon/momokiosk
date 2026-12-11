'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/Button';

export function RefreshButton() {
  const t = useTranslations('staff');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="secondary" disabled={pending} aria-busy={pending} onClick={() => startTransition(() => router.refresh())}>
      {t('refresh')}
    </Button>
  );
}
