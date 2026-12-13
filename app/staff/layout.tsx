import { getTranslations } from 'next-intl/server';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { LogoutButton } from '@/components/staff/LogoutButton';
import { StaffTabs } from '@/components/staff/StaffTabs';
import { isStaff } from '@/lib/auth/staff-session';
import { countOpenOrders } from '@/lib/db/orders';
import { countOpenRequests } from '@/lib/db/requests';
import { STAFF_TOPIC } from '@/lib/realtime/channels';

export default async function StaffLayout({ children }: LayoutProps<'/staff'>) {
  const t = await getTranslations();
  const signedIn = await isStaff();
  const [openRequests, openOrders] = signedIn ? await Promise.all([countOpenRequests(), countOpenOrders()]) : [0, 0];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 bg-sage px-6 py-3">
        <p className="font-semibold">
          {t('common.appName')} <span className="font-normal">{t('staff.signedInAs')}</span>
        </p>
        {signedIn ? <LogoutButton /> : null}
      </header>
      {signedIn ? <StaffTabs openRequests={openRequests} openOrders={openOrders} /> : null}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        {signedIn ? (
          <div className="mb-4 empty:hidden">
            <LiveRefresh topic={STAFF_TOPIC} />
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}
