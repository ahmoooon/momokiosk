import type { ReactNode } from 'react';

export type BadgeTone =
  | 'butter'
  | 'sage'
  | 'peach'
  | 'white'
  | 'cream'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'cancelled'
  | 'in_progress'
  | 'neutral';

const fills: Record<BadgeTone, string> = {
  butter: 'bg-butter',
  sage: 'bg-sage',
  peach: 'bg-peach',
  white: 'bg-white',
  cream: 'bg-cream',
  confirmed: 'bg-butter',
  checked_in: 'bg-sage',
  checked_out: 'bg-cream',
  cancelled: 'bg-peach',
  in_progress: 'bg-white',
  neutral: 'bg-cream',
};

/** Status pill: ink text on a v4 fill, always with a word. In progress carries a pulsing peach dot. */
export function Badge({ tone = 'neutral', dot, children }: { tone?: BadgeTone; dot?: boolean; children: ReactNode }) {
  const showDot = dot ?? tone === 'in_progress';
  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold text-ink ${fills[tone]}`}
    >
      {showDot ? <span aria-hidden="true" className="loop size-2 animate-[pulse-dot_2s_var(--ease-enter)_infinite] rounded-full bg-peach" /> : null}
      {children}
    </span>
  );
}
