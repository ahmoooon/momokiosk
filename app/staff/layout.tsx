import { getTranslations } from 'next-intl/server';
import { LogoutButton } from '@/components/staff/LogoutButton';
import { isStaff } from '@/lib/auth/staff-session';

export default async function StaffLayout({ children }: LayoutProps<'/staff'>) {
  const t = await getTranslations();
  const signedIn = await isStaff();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-hairline px-6 py-3">
        <p className="font-semibold">
          {t('common.appName')} <span className="font-normal text-ink-muted">{t('staff.signedInAs')}</span>
        </p>
        {signedIn ? <LogoutButton /> : null}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
