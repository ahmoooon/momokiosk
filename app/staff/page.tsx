import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { RefreshButton } from '@/components/staff/RefreshButton';
import { ReservationsTable, type StaffRow } from '@/components/staff/ReservationsTable';
import { ResetDemoButton } from '@/components/staff/ResetDemoButton';
import { isStaff } from '@/lib/auth/staff-session';
import { listReservations } from '@/lib/db/reservations';

export default async function StaffHome() {
  if (!(await isStaff())) redirect('/staff/login');
  const [t, format, reservations] = await Promise.all([getTranslations('staff'), getFormatter(), listReservations()]);
  const rows: StaffRow[] = reservations.map((r) => ({
    id: r.id,
    bookingId: r.bookingId,
    guestName: r.guestName,
    roomNumber: r.roomNumber,
    arrival: r.arrival,
    departure: r.departure,
    guests: r.guests,
    status: r.status,
    updatedLabel: format.dateTime(new Date(r.updatedAt), { dateStyle: 'medium', timeStyle: 'short' }),
  }));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold [font-stretch:87.5%]">{t('title')}</h1>
        <div className="flex gap-3">
          <RefreshButton />
          <ResetDemoButton />
        </div>
      </div>
      <ReservationsTable rows={rows} />
    </div>
  );
}
