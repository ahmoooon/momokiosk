'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function IdleWarning({ open, secondsLeft, onStillHere }: { open: boolean; secondsLeft: number; onStillHere: () => void }) {
  const t = useTranslations('kiosk.idle');
  return (
    <Modal open={open} onClose={onStillHere} title={t('title')} dismissible={false}>
      <p className="text-kiosk-body" aria-live="polite">
        {t('body', { seconds: secondsLeft })}
      </p>
      <Button size="kiosk" onClick={onStillHere} className="w-full">
        {t('stillHere')}
      </Button>
    </Modal>
  );
}
