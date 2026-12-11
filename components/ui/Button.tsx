import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'kiosk' | 'default';

const base =
  'inline-flex items-center justify-center gap-3 rounded-control font-semibold transition-colors duration-150 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 select-none';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper active:bg-pressed hover:bg-pressed',
  secondary: 'border border-ink bg-paper text-ink active:bg-surface hover:bg-surface',
  ghost: 'text-ink active:bg-surface hover:bg-surface',
};

const sizes: Record<ButtonSize, string> = {
  kiosk: 'min-h-14 px-6 text-kiosk-small',
  default: 'min-h-11 px-4 text-base',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'default', extra = ''): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

type Common = { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant, size, className = '', type = 'button', ...props }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className = '', ...props }: Common & ComponentProps<typeof Link>) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
