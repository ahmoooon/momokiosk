import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { RequestsTable, type StaffRequestView } from '@/components/staff/RequestsTable';
import { isStaff } from '@/lib/auth/staff-session';
import { listRequestsForStaff, STAFF_REQUEST_FILTERS, type StaffRequestFilter } from '@/lib/db/requests';

/** Staff request queue (M2 spec §6.5); `?filter=` picks open (default), completed, cancelled or all. */
export default async function StaffRequestsPage({ searchParams }: PageProps<'/staff/requests'>) {
  if (!(await isStaff())) redirect('/staff/login');
  const raw = (await searchParams).filter;
  const filter: StaffRequestFilter = STAFF_REQUEST_FILTERS.find((f) => f === raw) ?? 'open';
  const [t, format, requests] = await Promise.all([getTranslations('staff.requests'), getFormatter(), listRequestsForStaff(filter)]);
  const rows: StaffRequestView[] = requests.map((r) => ({
    id: r.id,
    roomNumber: r.roomNumber,
    firstName: r.firstName,
    category: r.category,
    quantity: r.quantity,
    notes: r.notes,
    status: r.status,
    requestedLabel: format.dateTime(new Date(r.createdAt), { dateStyle: 'medium', timeStyle: 'short' }),
  }));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold [font-stretch:87.5%]">{t('title')}</h1>
      <RequestsTable rows={rows} filter={filter} />
    </div>
  );
}
