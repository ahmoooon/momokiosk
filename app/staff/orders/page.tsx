import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { OrdersBoard, type OrderView } from '@/components/staff/OrdersBoard';
import { isStaff } from '@/lib/auth/staff-session';
import { listOrders } from '@/lib/db/orders';
import { klToday } from '@/lib/time';

/** Big Buns kitchen queue (M5 spec §5.4). Live through the staff layout's LiveRefresh. */
export default async function StaffOrdersPage() {
  if (!(await isStaff())) redirect('/staff/login');
  const [t, format, orders] = await Promise.all([getTranslations('staff.orders'), getFormatter(), listOrders(klToday())]);
  const views: OrderView[] = orders.map((o) => ({
    ...o,
    timeLabel: format.dateTime(new Date(o.createdAt), { hour: 'numeric', minute: '2-digit' }),
  }));
  const isOpen = (o: OrderView) => o.status !== 'completed' && o.status !== 'cancelled';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl">{t('title')}</h1>
        <p className="text-ink-muted">{t('intro')}</p>
      </div>
      <OrdersBoard open={views.filter(isOpen)} done={views.filter((o) => !isOpen(o))} />
    </div>
  );
}
