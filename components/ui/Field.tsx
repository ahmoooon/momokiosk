import type { ReactNode } from 'react';

/** Text input look: white, 3 px ink border, radius 16. Kiosk fields are 56 px tall, staff and booking 44 px. */
export function fieldClass(size: 'kiosk' | 'default' = 'default'): string {
  const common =
    'w-full rounded-input border-3 border-ink bg-white text-ink placeholder:text-ink-muted/70 ' +
    'aria-[invalid=true]:border-danger aria-[invalid=true]:bg-peach/15';
  return size === 'kiosk' ? `${common} min-h-14 px-4 text-kiosk-body` : `${common} min-h-11 px-3 text-base`;
}

/** Label above, optional hint, error in a peach-bordered note. */
export function Field({
  id,
  label,
  hint,
  error,
  size = 'default',
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  size?: 'kiosk' | 'default';
  children: ReactNode;
}) {
  const text = size === 'kiosk' ? 'text-kiosk-small' : 'text-sm';
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={`${text} font-bold`}>
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className={`${text} text-ink-muted`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={`${text} rounded-xl border-2 border-peach bg-peach/15 px-3 py-1.5 text-ink`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
