import { useTranslations } from 'next-intl';
import type { OrderStatus } from '@/lib/db/status';
import { Badge, type BadgeTone } from './Badge';

const TONES: Record<OrderStatus, BadgeTone> = {
  pending: 'butter',
  in_progress: 'in_progress',
  ready_for_pickup: 'butter',
  completed: 'sage',
  cancelled: 'peach',
};

/** Big Buns order status with its word; "Ready" (for pickup) is a butter fill with the dot, so it reads as waiting at the counter. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations('common.status');
  return (
    <Badge tone={TONES[status]} dot={status === 'ready_for_pickup' || undefined}>
      {t(status)}
    </Badge>
  );
}
