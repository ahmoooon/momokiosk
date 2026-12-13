'use client';

import { useTranslations } from 'next-intl';
import { ChoiceButton } from './ReviewStep';

export type Fulfilment = 'room' | 'pickup';

/** A verified guest: room delivery or pickup, then pay now or charge to the room (M5 spec §5.3). */
export function ChooseStep({
  room,
  fulfilment,
  placing,
  error,
  onFulfilment,
  onPayNow,
  onCharge,
}: {
  room: string;
  fulfilment: Fulfilment | null;
  placing: boolean;
  error: string | null;
  onFulfilment: (f: Fulfilment) => void;
  onPayNow: () => void;
  onCharge: () => void;
}) {
  const t = useTranslations('kiosk.bigBuns');
  return (
    <section className="flex flex-col gap-6">
      <h2 className="text-kiosk-title font-semibold">{t('chooseTitle')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <ChoiceButton title={t('deliverTo', { room })} pressed={fulfilment === 'room'} disabled={placing} onClick={() => onFulfilment('room')} />
        <ChoiceButton title={t('pickUp')} pressed={fulfilment === 'pickup'} disabled={placing} onClick={() => onFulfilment('pickup')} />
      </div>

      {fulfilment ? (
        <div className="flex flex-col gap-4">
          <h2 className="text-kiosk-title font-semibold">{t('payTitle')}</h2>
          {error ? (
            <p role="alert" className="rounded-tile border-3 border-peach bg-white p-4 text-kiosk-body font-bold">
              {error}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceButton title={t('payNow')} disabled={placing} onClick={onPayNow} tone="bg-peach" />
            <ChoiceButton
              title={placing ? t('placing') : t('chargeRoom', { room })}
              hint={t('chargeNote')}
              disabled={placing}
              onClick={onCharge}
              tone="bg-butter"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
