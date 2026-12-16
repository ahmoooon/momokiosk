import { getServiceClient } from '../db/client.ts';
import { claimDueReminders } from '../db/notify.ts';
import { KL_TZ } from '../time.ts';
import type { NotifyT } from './messages.ts';
import { defaultNotifyDeps, notifyStay } from './send.ts';

// What sends a guest notification (M9 spec goal 4). Each one is called from after(),
// so a failure is logged and never reaches the staff or cron response.

type Key = Parameters<NotifyT>[0]; // keys built from DB values (category, status)

export async function notifyRequestStatus(requestId: string, status: string): Promise<void> {
  try {
    const { data } = await getServiceClient()
      .from('service_requests')
      .select('reservation_id, category, reservations!inner(room_token)')
      .eq('id', requestId)
      .maybeSingle();
    if (!data) return;
    await notifyStay(
      data.reservation_id,
      'request_status',
      (t) => ({ text: t('notify.request', { item: t(`kiosk.services.items.${data.category}.label` as Key), status: t(`common.status.${status}` as Key) }) }),
      defaultNotifyDeps(data.reservations.room_token),
    );
  } catch (e) {
    console.error('request notification failed:', (e as Error).message);
  }
}

export async function notifyOrderStatus(orderId: string, status: string): Promise<void> {
  try {
    const { data } = await getServiceClient().from('orders').select('reservation_id, order_number, reservations(room_token)').eq('id', orderId).maybeSingle();
    if (!data?.reservation_id) return; // Walk-in orders have no stay to notify.
    await notifyStay(
      data.reservation_id,
      'order_status',
      (t) => ({ text: t('notify.order', { number: data.order_number, status: t(`common.status.${status}` as Key) }) }),
      defaultNotifyDeps(data.reservations?.room_token ?? null),
    );
  } catch (e) {
    console.error('order notification failed:', (e as Error).message);
  }
}

/** Every reminder for an event starting within the hour, once each. Returns how many stays were notified. */
export async function sendDueReminders(now: Date = new Date()): Promise<number> {
  const due = await claimDueReminders(now);
  if (!due.length) return 0;
  const { data: stays } = await getServiceClient()
    .from('reservations')
    .select('id, room_token')
    .in('id', [...new Set(due.map((d) => d.reservationId))]);
  const tokens = new Map((stays ?? []).map((s) => [s.id, s.room_token]));
  await Promise.all(
    due.map((d) =>
      notifyStay(
        d.reservationId,
        'event_reminder',
        (t, { locale }) => ({
          text: t('notify.reminder', {
            event: d.eventTitle,
            time: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: KL_TZ }).format(new Date(d.startsAt)),
          }),
        }),
        defaultNotifyDeps(tokens.get(d.reservationId) ?? null),
      ),
    ),
  );
  return due.length;
}
