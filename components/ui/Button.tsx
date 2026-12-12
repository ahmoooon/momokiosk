import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ink' | 'sage' | 'butter' | 'ghost';
export type ButtonSize = 'kiosk' | 'default';

const base =
  'inline-flex items-center justify-center gap-3 text-center font-bold select-none ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

/** Chunky v4 fills; every filled variant presses down on its hard shadow. */
const variants: Record<ButtonVariant, string> = {
  primary: 'press bg-peach text-ink',
  secondary: 'press bg-cream text-ink',
  ink: 'press bg-ink text-cream',
  sage: 'press bg-sage text-ink',
  butter: 'press bg-butter text-ink',
  ghost: 'text-ink underline-offset-4 transition-colors duration-150 hover:bg-butter/40 active:bg-butter/70',
};

const sizes: Record<ButtonSize, string> = {
  kiosk: 'min-h-[76px] rounded-button px-7 text-button',
  default: 'press-sm min-h-11 rounded-control px-4 text-base',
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
