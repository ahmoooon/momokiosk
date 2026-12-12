'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Staff sections under the header; the Requests tab carries the open-request count. */
export function StaffTabs({ openRequests }: { openRequests: number }) {
  const t = useTranslations('staff.tabs');
  const pathname = usePathname();
  const tabs = [
    { href: '/staff', label: t('reservations'), active: pathname === '/staff' },
    { href: '/staff/requests', label: t('requests', { count: openRequests }), active: pathname.startsWith('/staff/requests') },
    { href: '/staff/events', label: t('events'), active: pathname.startsWith('/staff/events') },
  ] as const;

  return (
    <nav aria-label={t('label')} className="border-b border-hairline">
      <ul className="mx-auto flex w-full max-w-6xl gap-6 px-6">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              className={
                'flex min-h-11 items-center border-b-2 font-medium tabular-nums ' +
                (tab.active ? 'border-ink text-ink' : 'border-transparent text-ink-muted hover:text-ink')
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
