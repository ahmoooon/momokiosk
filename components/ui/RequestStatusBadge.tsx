import { useTranslations } from 'next-intl';
import type { WorkStatus } from '@/lib/db/status';
import { Badge, type BadgeTone } from './Badge';

const TONES: Record<WorkStatus, BadgeTone> = {
  pending: 'butter',
  in_progress: 'in_progress',
  completed: 'sage',
  cancelled: 'peach',
};

/** Request status with its text label (colour never carries meaning alone). */
export function RequestStatusBadge({ status }: { status: WorkStatus }) {
  const t = useTranslations('common.status');
  return <Badge tone={TONES[status]}>{t(status)}</Badge>;
}
