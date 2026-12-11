'use client';

import { useTranslations } from 'next-intl';
import { Button } from './Button';

/** Says what went wrong and offers the way forward (retry and/or cancel). */
export function ErrorState({
  message,
  onRetry,
  onCancel,
  size = 'kiosk',
}: {
  message: string;
  onRetry?: () => void;
  onCancel?: () => void;
  size?: 'kiosk' | 'default';
}) {
  const t = useTranslations('common');
  return (
    <div role="alert" className="flex flex-col gap-6 border-s-4 border-status-cancelled bg-paper py-2 ps-6">
      <p className={size === 'kiosk' ? 'text-kiosk-body' : 'text-base'}>{message}</p>
      {onRetry || onCancel ? (
        <div className="flex flex-wrap gap-3">
          {onRetry ? (
            <Button size={size} onClick={onRetry}>
              {t('retry')}
            </Button>
          ) : null}
          {onCancel ? (
            <Button size={size} variant="secondary" onClick={onCancel}>
              {t('cancel')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
