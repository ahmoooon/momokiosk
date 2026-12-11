'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';

export function LogoutButton() {
  const t = useTranslations('staff');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch('/api/staff/logout', { method: 'POST' }).catch(() => null);
        router.replace('/staff/login');
        router.refresh();
      }}
    >
      {t('logout')}
    </Button>
  );
}
