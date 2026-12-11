import { useTranslations } from 'next-intl';

/** Neutral frame for assets we don't have yet. The label is real text, never baked into an image. */
export function Placeholder({ label, className = '' }: { label?: string; className?: string }) {
  const t = useTranslations('common');
  return (
    <div
      className={`flex items-center justify-center border border-dashed border-ink-muted bg-surface p-4 text-center text-sm font-medium text-ink-muted ${className}`}
    >
      {label ?? t('placeholderPhoto')}
    </div>
  );
}
