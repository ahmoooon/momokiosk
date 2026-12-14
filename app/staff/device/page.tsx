import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { DeviceSettings } from '@/components/staff/DeviceSettings';
import { isStaff } from '@/lib/auth/staff-session';

/** Settings for the physical iPad: QR input, sound test, full screen (M8 spec goal 5). */
export default async function StaffDevicePage() {
  if (!(await isStaff())) redirect('/staff/login');
  const t = await getTranslations('staff.device');
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="max-w-2xl text-ink-muted">{t('intro')}</p>
      </div>
      <DeviceSettings />
    </div>
  );
}
