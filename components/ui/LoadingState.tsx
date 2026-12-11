import { useTranslations } from 'next-intl';

/** Visible loading state; announced politely to screen readers. */
export function LoadingState({ label }: { label?: string }) {
  const t = useTranslations('common');
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 py-12 text-ink-muted">
      <span className="relative block h-1 w-40 overflow-hidden bg-surface">
        <span className="absolute inset-y-0 start-0 w-1/3 animate-pulse bg-ink" />
      </span>
      <span className="text-kiosk-small">{label ?? t('loading')}</span>
    </div>
  );
}
