import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { BigBunsSettingsForm } from '@/components/staff/BigBunsSettingsForm';
import { MenuEditor } from '@/components/staff/MenuEditor';
import { isStaff } from '@/lib/auth/staff-session';
import { getBigBunsSettings, getMenu } from '@/lib/db/menu';
import { MENU_CATEGORIES, MENU_PHOTOS } from '@/lib/db/menu-seed';

/** Staff edit the Big Buns menu, hours and promotion (M5 spec §5.4). The kiosk follows through the `menu` ping. */
export default async function StaffMenuPage() {
  if (!(await isStaff())) redirect('/staff/login');
  const [t, menu, settings] = await Promise.all([getTranslations('staff.menu'), getMenu(), getBigBunsSettings()]);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl">{t('title')}</h1>
        <p className="text-ink-muted">{t('intro')}</p>
      </div>
      <BigBunsSettingsForm initial={settings} />
      {/* Categories and photos go down as props so the seed file stays out of the client bundle. */}
      <MenuEditor items={menu} categories={[...MENU_CATEGORIES]} photos={MENU_PHOTOS} />
    </div>
  );
}
