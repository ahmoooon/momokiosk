import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/staff/LoginForm';
import { isStaff } from '@/lib/auth/staff-session';

export default async function StaffLogin() {
  if (await isStaff()) redirect('/staff');
  const t = await getTranslations('staff.login');
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 pt-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold [font-stretch:87.5%]">{t('title')}</h1>
        <p className="text-ink-muted">{t('intro')}</p>
      </div>
      <LoginForm />
    </div>
  );
}
