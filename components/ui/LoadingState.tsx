import { useTranslations } from 'next-intl';

/** Visible loading state; announced politely to screen readers. */
export function LoadingState({ label }: { label?: string }) {
  const t = useTranslations('common');
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 py-12 text-ink-muted">
      <span aria-hidden="true" className="flex gap-2">
        {[0, 150, 300].map((d) => (
          <span key={d} className="loop size-3 animate-[dot-bob_1s_infinite] rounded-full bg-ink" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
      <span className="text-kiosk-small">{label ?? t('loading')}</span>
    </div>
  );
}
