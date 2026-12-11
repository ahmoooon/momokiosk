import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { findByRoomToken } from '@/lib/db/reservations';
import { firstName } from '@/lib/db/stay-rules';
import { normaliseToken } from '@/lib/ids/tokens';
import { DAY_FORMAT, dayToDate } from '@/lib/i18n/format';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Minimal in M1: the verified guest's room page (M2 adds the inbox). */
export default async function RoomPage({ params }: PageProps<'/room/[token]'>) {
  const token = normaliseToken((await params).token);
  const stay = token ? await findByRoomToken(token) : null;
  if (!stay) notFound();
  const t = await getTranslations('room');

  if (stay.status === 'checked_out') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6">
        <p className="text-xl">{t('stayEnded')}</p>
      </main>
    );
  }
  if (stay.status !== 'checked_in') notFound();

  const format = await getFormatter();
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-6 py-12">
      <div className="flex flex-col gap-2">
        <p className="text-ink-muted">{t('greeting', { firstName: firstName(stay.guestName) })}</p>
        <h1 className="text-5xl font-bold [font-stretch:87.5%]">{t('title', { room: stay.roomNumber })}</h1>
        <p className="text-lg">
          {t('stay', {
            arrival: format.dateTime(dayToDate(stay.arrival), DAY_FORMAT),
            departure: format.dateTime(dayToDate(stay.departure), DAY_FORMAT),
          })}
        </p>
      </div>
      <p className="border-t border-hairline pt-6 text-ink-muted">{t('comingSoon')}</p>
    </main>
  );
}
