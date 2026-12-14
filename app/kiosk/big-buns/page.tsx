import { BigBunsScreen } from '@/components/kiosk/big-buns/BigBunsScreen';
import { throwIfTestFault } from '@/lib/test-fault';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { getLocale } from 'next-intl/server';
import { getBigBunsSettings, getMenu } from '@/lib/db/menu';
import { localiseMenuPage } from '@/lib/i18n/content-server';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { MENU_TOPIC } from '@/lib/realtime/channels';
import { isOpenAt } from '@/lib/rules/big-buns';

/** Big Buns menu and ordering (M5 spec §5.3). Open to everyone; staff edits show up live. */
export default async function BigBunsPage() {
  await throwIfTestFault('big-buns');
  const [raw, rawSettings, l] = await Promise.all([getMenu(), getBigBunsSettings(), getLocale()]);
  // Staff-entered names, descriptions and promotion in the guest's language (M7 spec §5.2).
  const { menu, settings } = await localiseMenuPage(raw, rawSettings, isLocale(l) ? l : DEFAULT_LOCALE);
  return (
    <KioskPage>
      <LiveRefresh topic={MENU_TOPIC} />
      <BigBunsScreen menu={menu} settings={settings} openAtRender={isOpenAt(settings, new Date())} />
    </KioskPage>
  );
}
