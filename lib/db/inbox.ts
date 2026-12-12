import { listRemindersForStay, type StayReminder } from './reminders.ts';
import { listRequestsForStay, type ServiceRequest } from './requests.ts';
import { getCheckoutSummary } from './reservations.ts';

export type Inbox = {
  requests: ServiceRequest[];
  reminders: StayReminder[];
  balance: { totalMyr: number; lines: { name: string; amountMyr: number }[] };
};

/** Everything the room page shows besides the stay itself (M2 spec §6.4). */
export async function getInbox(reservationId: string): Promise<Inbox> {
  const [requests, reminders, summary] = await Promise.all([
    listRequestsForStay(reservationId),
    listRemindersForStay(reservationId),
    getCheckoutSummary(reservationId),
  ]);
  return { requests, reminders, balance: { totalMyr: summary?.balanceMyr ?? 0, lines: summary?.lines ?? [] } };
}
