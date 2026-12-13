import { BigBunsScreen } from '@/components/kiosk/big-buns/BigBunsScreen';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { getBigBunsSettings, getMenu } from '@/lib/db/menu';
import { MENU_TOPIC } from '@/lib/realtime/channels';
import { isOpenAt } from '@/lib/rules/big-buns';

/** Big Buns menu and ordering (M5 spec §5.3). Open to everyone; staff edits show up live. */
export default async function BigBunsPage() {
  const [menu, settings] = await Promise.all([getMenu(), getBigBunsSettings()]);
  return (
    <KioskPage>
      <LiveRefresh topic={MENU_TOPIC} />
      <BigBunsScreen menu={menu} settings={settings} openAtRender={isOpenAt(settings, new Date())} />
    </KioskPage>
  );
}
