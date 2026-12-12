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
      <h1 className="text-sign">{t('title')}</h1>

      {guest ? (
        <section className="flex flex-col gap-8">
          <div data-testid="room-block" className="rounded-card border-3 border-ink bg-butter p-[clamp(1.5rem,4vw,2.5rem)] shadow-slab">
            <p className="font-display text-[clamp(3rem,8vw,5.5rem)] leading-none font-extrabold tracking-tight tabular-nums">
              {t('roomLabel', { room: guest.roomNumber })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-8 rounded-tile border-3 border-ink bg-white p-6">
            <QrCodeClient value={guest.roomUrl} label={tCheckin('roomLinkLabel')} size={240} />
            <p className="max-w-sm text-kiosk-body">{t('qrHint')}</p>
          </div>
          <Button size="kiosk" variant="sage" className="w-full" onClick={returnToWelcome}>
            {t('done')}
          </Button>
        </section>
      ) : ready ? (
        <section className="flex flex-col gap-6">
          <h2 className="text-kiosk-title">{t('verifyTitle')}</h2>
          <VerifyStep purpose="instay" onVerified={() => void refresh()} />
        </section>
      ) : (
        <LoadingState />
      )}
    </div>
    </KioskPage>
  );
}
