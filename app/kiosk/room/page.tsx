'use client';

import { useTranslations } from 'next-intl';
import { useKioskGuest, useReturnToWelcome } from '@/components/kiosk/KioskShell';
import { VerifyStep } from '@/components/kiosk/VerifyStep';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { QrCodeClient } from '@/components/ui/QrCodeClient';
import { KioskPage } from '@/components/kiosk/KioskPage';

/** Room information: the verified guest's room number and a QR to their room page (M2 spec §6.7). */
export default function RoomInfoPage() {
  const t = useTranslations('kiosk.roomInfo');
  const tCheckin = useTranslations('kiosk.checkin');
  const { guest, ready, refresh } = useKioskGuest();
  const returnToWelcome = useReturnToWelcome();

  return (
    <KioskPage>
    <div className="flex flex-col gap-8">
      <h1 className="text-sign font-bold [font-stretch:87.5%]">{t('title')}</h1>

      {guest ? (
        <section className="flex flex-col gap-8">
          <p className="text-[clamp(3rem,8vw,5rem)] leading-none font-bold tabular-nums [font-stretch:87.5%]">
            {t('roomLabel', { room: guest.roomNumber })}
          </p>
          <div className="flex flex-wrap items-center gap-8 border-y border-hairline py-8">
            <QrCodeClient value={guest.roomUrl} label={tCheckin('roomLinkLabel')} size={240} />
            <p className="max-w-sm text-kiosk-body">{t('qrHint')}</p>
          </div>
          <Button size="kiosk" className="w-full" onClick={returnToWelcome}>
            {t('done')}
          </Button>
        </section>
      ) : ready ? (
        <section className="flex flex-col gap-6">
          <h2 className="text-kiosk-title font-semibold [font-stretch:87.5%]">{t('verifyTitle')}</h2>
          <VerifyStep purpose="instay" onVerified={() => void refresh()} />
        </section>
      ) : (
        <LoadingState />
      )}
    </div>
    </KioskPage>
  );
}
