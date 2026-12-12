import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { EventsList, type StaffEventView } from '@/components/staff/EventsList';
import { isStaff } from '@/lib/auth/staff-session';
import { listEventsForStaff, type HotelEvent } from '@/lib/db/events';
import { EVENT_TIME_FORMAT } from '@/lib/i18n/format';
import { isoToKlLocal } from '@/lib/time';

/** Staff manage the Playground events guests see at the kiosk (M2 spec §6.6). */
export default async function StaffEventsPage() {
  if (!(await isStaff())) redirect('/staff/login');
  const [t, tKiosk, format, events] = await Promise.all([
    getTranslations('staff.events'),
    getTranslations('kiosk.playground'),
    getFormatter(),
    listEventsForStaff(new Date()),
  ]);

  const view = (e: HotelEvent): StaffEventView => ({
    id: e.id,
    title: e.title,
    whenLabel: format.dateTime(new Date(e.startsAt), EVENT_TIME_FORMAT),
    venue: e.venue,
    feeLabel: e.feeMyr ? tKiosk('fee', { amount: e.feeMyr.toFixed(2) }) : tKiosk('free'),
    availability: e.availability,
    isSample: e.isSample,
    values: {
      title: e.title,
      description: e.description,
      venue: e.venue,
      startsAt: isoToKlLocal(e.startsAt),
      endsAt: e.endsAt ? isoToKlLocal(e.endsAt) : '',
      feeMyr: e.feeMyr === null ? '' : String(e.feeMyr),
      requirements: e.requirements ?? '',
      registrationUrl: e.registrationUrl ?? '',
      availability: e.availability,
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold [font-stretch:87.5%]">{t('title')}</h1>
        <p className="text-ink-muted">{t('intro')}</p>
      </div>
      <EventsList upcoming={events.upcoming.map(view)} past={events.past.map(view)} />
    </div>
  );
}
