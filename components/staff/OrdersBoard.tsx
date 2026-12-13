'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { OrderStatusBadge } from '@/components/ui/OrderStatusBadge';
import type { StaffOrder } from '@/lib/db/orders';
import { orderNextStatuses, type OrderStatus } from '@/lib/db/status';
import { MONEY_FORMAT } from '@/lib/i18n/format';

export type OrderView = StaffOrder & { timeLabel: string };
type Move = { id: string; orderNumber: string; from: OrderStatus; to: OrderStatus };

/** The Big Buns queue: open orders as cards with their next step, today's finished ones folded away (M5 spec §5.4). */
export function OrdersBoard({ open, done }: { open: OrderView[]; done: OrderView[] }) {
  const t = useTranslations('staff.orders');
  const tErrors = useTranslations('errors');
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Move | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  async function move({ id, from, to }: Move) {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/staff/orders/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from, to }),
      });
      if (res.status === 409) setToast(tErrors('conflict'));
      else if (!res.ok) setToast(t('failed'));
    } catch {
      setToast(t('failed'));
    }
    setBusyId(null);
    setConfirm(null);
    router.refresh();
  }

  const actionLabel = (o: OrderView, to: OrderStatus) =>
    to === 'in_progress' ? t('actions.start') : to === 'ready_for_pickup' ? t('actions.ready') : o.fulfilment === 'room' ? t('actions.delivered') : t('actions.collected');

  return (
    <div className="flex flex-col gap-8">
      <section aria-label={t('openLabel')} data-testid="orders-open">
        {open.length === 0 ? (
          <p className="rounded-card border-3 border-ink bg-white p-6 text-ink-muted">{t('empty')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {open.map((o) => {
              const next = orderNextStatuses(o.status, o.fulfilment);
              const busy = busyId === o.id;
              return (
                <OrderCard key={o.id} order={o}>
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    {next
                      .filter((to) => to !== 'cancelled')
                      .map((to) => (
                        <Button key={to} disabled={busy} aria-busy={busy || undefined} onClick={() => void move({ id: o.id, orderNumber: o.orderNumber, from: o.status, to })}>
                          {actionLabel(o, to)}
                        </Button>
                      ))}
                    {next.includes('cancelled') ? (
                      <Button variant="secondary" disabled={busy} onClick={() => setConfirm({ id: o.id, orderNumber: o.orderNumber, from: o.status, to: 'cancelled' })}>
                        {t('actions.cancel')}
                      </Button>
                    ) : null}
                  </div>
                </OrderCard>
              );
            })}
          </div>
        )}
      </section>

      <details data-testid="orders-done" className="group rounded-card border-3 border-ink bg-cream">
        <summary className="flex min-h-12 cursor-pointer items-center gap-3 px-5 font-bold">
          <span aria-hidden="true" className="transition-transform duration-150 group-open:rotate-90">
            ›
          </span>
          {t('doneTitle', { count: done.length })}
        </summary>
        <div className="border-t-3 border-ink p-5">
          {done.length === 0 ? (
            <p className="text-ink-muted">{t('doneEmpty')}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {done.map((o) => (
                <OrderCard key={o.id} order={o} quiet />
              ))}
            </div>
          )}
        </div>
      </details>

      <Modal open={confirm !== null} onClose={() => !busyId && setConfirm(null)} title={t('cancelTitle')}>
        <p>{t('cancelBody', { order: confirm?.orderNumber ?? '' })}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={busyId !== null} onClick={() => setConfirm(null)}>
            {t('keep')}
          </Button>
          <Button disabled={busyId !== null} onClick={() => confirm && void move(confirm)} className="bg-danger! text-cream!">
            {t('cancelConfirm')}
          </Button>
        </div>
      </Modal>
      <div
        role="status"
        aria-live="polite"
        className={toast ? 'fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md rounded-2xl border-3 border-peach bg-white px-4 py-3 font-bold text-ink shadow-small' : 'sr-only'}
      >
        {toast}
      </div>
    </div>
  );
}

/** One order: who it's for (pickup number or room) in big type, then what to make. */
function OrderCard({ order: o, quiet, children }: { order: OrderView; quiet?: boolean; children?: React.ReactNode }) {
  const t = useTranslations('staff.orders');
  const format = useFormatter();
  const money = (n: number) => t('price', { amount: format.number(n, MONEY_FORMAT) });
  const headingId = `order-${o.id}`;
  const heading = o.fulfilment === 'pickup' && o.pickupNumber !== null ? t('pickup', { number: o.pickupNumber }) : t('room', { number: o.roomNumber ?? '' });
  return (
    <article aria-labelledby={headingId} className={`flex flex-col gap-3 rounded-card border-3 border-ink p-5 ${quiet ? 'bg-white/70' : 'bg-white'}`}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={headingId} className={`font-display font-extrabold tabular-nums ${quiet ? 'text-2xl' : 'text-4xl'}`}>
          {heading}
        </h2>
        <OrderStatusBadge status={o.status} />
      </div>
      <p className="flex flex-wrap gap-x-2 text-sm text-ink-muted">
        <span className="font-mono">{o.orderNumber}</span>
        <span aria-hidden="true">·</span>
        <span>{t('placedAt', { time: o.timeLabel })}</span>
        {o.fulfilment === 'pickup' && o.roomNumber ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{t('room', { number: o.roomNumber })}</span>
          </>
        ) : null}
      </p>
      <ul className="flex flex-col gap-1 text-lg">
        {o.items.map((i, n) => (
          <li key={n} className="font-semibold">
            {t('line', { quantity: i.quantity, name: i.name })}
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between gap-3 border-t border-hairline pt-3">
        <span className="rounded-full border-2 border-ink bg-cream px-3 py-0.5 text-sm font-bold">{o.payment === 'pay_now' ? t('paid') : t('roomCharge')}</span>
        <span className="font-bold tabular-nums">
          {t('total')} {money(o.totalMyr)}
        </span>
      </p>
      {children}
    </article>
  );
}
