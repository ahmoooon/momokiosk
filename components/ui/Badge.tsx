import type { ReactNode } from 'react';

export type BadgeTone = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled' | 'in_progress' | 'neutral';

const tones: Record<BadgeTone, string> = {
  confirmed: 'text-status-confirmed border-status-confirmed',
  checked_in: 'text-status-checked-in border-status-checked-in',
  checked_out: 'text-status-checked-out border-status-checked-out',
  cancelled: 'text-status-cancelled border-status-cancelled',
  in_progress: 'text-hue-transport border-hue-transport',
  neutral: 'text-ink-muted border-hairline',
};

/** Status label: colour always comes with text, never alone. */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-medium ${tones[tone]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
