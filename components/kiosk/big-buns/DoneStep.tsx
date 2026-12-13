'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';

export type PlacedOrder = { orderNumber: string; pickupNumber: number | null; totalMyr: number; roomNumber: string | null };

/** The pickup number to show at the counter, or "on its way to Room N"; paid or charged. */
export function DoneStep({
  order,
  payment,
  onNewOrder,
  onDone,
}: {
  order: PlacedOrder;
  payment: 'pay_now' | 'room_charge';
  onNewOrder: () => void;
  onDone: () => void;
}) {
  const t = useTranslations('kiosk.bigBuns');
  return (
    <section className="flex flex-col gap-8">
      <div data-testid="order-done" className="flex flex-col gap-4 rounded-card border-3 border-ink bg-white p-6 shadow-slab">
        <h2 className="text-kiosk-title font-semibold">{t('doneTitle')}</h2>
        {order.pickupNumber !== null ? (
          <>
            <p aria-hidden="true" data-testid="pickup-number" className="font-display text-[clamp(5rem,16vw,9rem)] leading-none font-extrabold tabular-nums">
              {order.pickupNumber}
            </p>
            <p className="text-kiosk-body">{t.rich('donePickup', { number: order.pickupNumber, b: (c) => <b>{c}</b> })}</p>
          </>
        ) : (
          <p className="text-kiosk-body font-semibold">{t('doneRoom', { room: order.roomNumber ?? '' })}</p>
        )}
        <p className="flex flex-wrap items-center gap-3 text-kiosk-small">
          <span className="rounded-full border-2 border-ink bg-sage px-3 py-1 font-bold">
            {payment === 'room_charge' ? t('charged', { room: order.roomNumber ?? '' }) : t('paid')}
          </span>
          <span className="text-ink-muted">{t('orderRef', { orderNumber: order.orderNumber })}</span>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="kiosk" onClick={onNewOrder}>
          {t('newOrder')}
        </Button>
        <Button size="kiosk" onClick={onDone}>
          {t('done')}
        </Button>
      </div>
    </section>
  );
}
