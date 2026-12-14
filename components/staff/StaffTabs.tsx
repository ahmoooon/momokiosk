'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Staff sections under the header; Requests and Orders carry their open counts. */
export function StaffTabs({ openRequests, openOrders }: { openRequests: number; openOrders: number }) {
  const t = useTranslations('staff.tabs');
  const pathname = usePathname();
  const tabs = [
    { href: '/staff', label: t('reservations'), active: pathname === '/staff' },
    { href: '/staff/requests', label: t('requests', { count: openRequests }), active: pathname.startsWith('/staff/requests') },
    { href: '/staff/orders', label: t('orders', { count: openOrders }), active: pathname.startsWith('/staff/orders') },
    { href: '/staff/events', label: t('events'), active: pathname.startsWith('/staff/events') },
    { href: '/staff/menu', label: t('menu'), active: pathname.startsWith('/staff/menu') },
    { href: '/staff/malls', label: t('malls'), active: pathname.startsWith('/staff/malls') },
    { href: '/staff/device', label: t('device'), active: pathname.startsWith('/staff/device') },
  ] as const;

  return (
    <nav aria-label={t('label')} className="border-b-3 border-ink bg-cream">
      <ul className="mx-auto flex w-full max-w-6xl flex-wrap gap-2 px-6 py-3">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              className={
                'flex min-h-11 items-center rounded-full border-2 px-5 font-bold tabular-nums transition-colors ' +
                (tab.active ? 'border-ink bg-ink text-cream' : 'border-transparent text-ink hover:border-ink hover:bg-butter')
              }
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
