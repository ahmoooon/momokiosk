import type { HTMLAttributes } from 'react';

/** White card with the chunky ink border. */
export function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-tile border-3 border-ink bg-white p-6 ${className}`} {...props} />;
}
