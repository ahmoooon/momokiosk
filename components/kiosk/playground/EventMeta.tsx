import { useTranslations } from 'next-intl';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { HotelEvent } from '@/lib/db/events';
import type { EventAvailability } from '@/lib/rules/event-form';

const AVAILABILITY_TONES: Record<EventAvailability, BadgeTone> = {
  open: 'sage',
  limited: 'butter',
  full: 'peach',
};

/** "Free" or "MYR 45.00": a zero or missing fee is free. */
export function FeeText({ fee }: { fee: number | null }) {
  const t = useTranslations('kiosk.playground');
  return <span dir={fee ? 'ltr' : undefined} className="font-semibold tabular-nums">{fee ? t('fee', { amount: fee.toFixed(2) }) : t('free')}</span>;
}

export function AvailabilityBadge({ availability }: { availability: EventAvailability }) {
  const t = useTranslations('kiosk.playground.availability');
  return <Badge tone={AVAILABILITY_TONES[availability]}>{t(availability)}</Badge>;
}

export function SampleBadge({ event }: { event: Pick<HotelEvent, 'isSample'> }) {
  const t = useTranslations('kiosk.playground');
  return event.isSample ? <Badge tone="white">{t('sample')}</Badge> : null;
}
