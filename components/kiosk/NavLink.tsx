'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { setNavDirection, type NavDirection } from '@/lib/kiosk/nav-direction';

/** A kiosk link whose destination slides in from the direction of travel. */
export function NavLink({ dir, onClick, ...props }: ComponentProps<typeof Link> & { dir: NavDirection }) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        setNavDirection(dir);
        onClick?.(e);
      }}
    />
  );
}
