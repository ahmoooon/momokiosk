import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`border border-hairline bg-paper p-6 ${className}`} {...props} />;
}
