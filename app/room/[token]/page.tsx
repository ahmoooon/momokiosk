import type { Metadata } from 'next';
import { throwIfTestFault } from '@/lib/test-fault';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { EventBanner } from '@/components/room/EventBanner';
import { PushToggle } from '@/components/room/PushToggle';
import { TelegramConnect } from '@/components/room/TelegramConnect';
import { RequestStatusBadge } from '@/components/ui/RequestStatusBadge';
import { getInbox } from '@/lib/db/inbox';
import { findByRoomToken } from '@/lib/db/reservations';
import { firstName } from '@/lib/db/stay-rules';
import { normaliseToken } from '@/lib/ids/tokens';
import { DAY_FORMAT, EVENT_TIME_FORMAT, MONEY_FORMAT, dayToDate } from '@/lib/i18n/format';
import { roomTopic } from '@/lib/realtime/topics';
import { isEventEnded } from '@/lib/rules/events';

export async function generateMetadata({ params }: PageProps<'/room/[token]'>): Promise<Metadata> {
  const token = normaliseToken((await params).token);
  return { robots: { index: false, follow: false }, manifest: token ? `/room/${token}/manifest.webmanifest` : undefined };
}

/**
 * The verified guest's room page (M2 spec §6.4): stay, live request statuses,
 * event reminders and room charges. Read-only: actions happen at the kiosk.
 */
export default async function RoomPage({ params }: PageProps<'/room/[token]'>) {
  await throwIfTestFault('inbox');
  const token = normaliseToken((await params).token);
  const stay = token ? await findByRoomToken(token) : null;
  if (!stay || !token) notFound();
  const t = await getTranslations();

  if (stay.status === 'checked_out') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6">
        <p className="rounded-tile border-3 border-ink bg-white p-6 text-xl font-bold">{t('room.stayEnded')}</p>
      </main>
    );
  }
  if (stay.status !== 'checked_in') notFound();

  const [format, inbox] = await Promise.all([getFormatter(), getInbox(stay.id)]);
  const now = new Date();
  const reminders = [...inbox.reminders].sort((a, b) => {
    const endedA = isEventEnded(a.event, now);
    const endedB = isEventEnded(b.event, now);
    if (endedA !== endedB) return endedA ? 1 : -1;
    return a.event.startsAt.localeCompare(b.event.startsAt);
  });
  const sectionTitle = 'text-2xl';
  const card = 'rounded-tile border-3 border-ink bg-white px-5';
  const item = 'flex flex-col gap-1 border-b-2 border-ink/15 py-4 last:border-b-0';

  return (
    <div className="min-h-dvh">
      <header data-testid="room-header" className="border-b-3 border-ink bg-sage">
        <div className="mx-auto flex max-w-xl flex-col gap-2 px-6 pt-10 pb-8">
          <p className="font-display text-2xl font-extrabold tracking-tight" translate="no">
            MoMo<span className="text-butter">’</span>s
          </p>
          <p className="mt-4 text-lg">{t('room.greeting', { firstName: firstName(stay.guestName) })}</p>
          <h1 className="text-5xl leading-none">{t('room.title', { room: stay.roomNumber })}</h1>
          <p className="text-lg">
          {t('room.stay', {
            arrival: format.dateTime(dayToDate(stay.arrival), DAY_FORMAT),
            departure: format.dateTime(dayToDate(stay.departure), DAY_FORMAT),
          })}
          </p>
        </div>
      </header>
    <main className="mx-auto flex max-w-xl flex-col gap-10 px-6 py-8">
      <LiveRefresh topic={roomTopic(token)} />
      <EventBanner
        nowIso={now.toISOString()}
        events={inbox.reminders.map((r) => ({ id: r.event.id, title: r.event.title, startsAt: r.event.startsAt, endsAt: r.event.endsAt }))}
      />

      <section aria-labelledby="notify-h" className="flex flex-col gap-3">
        <h2 id="notify-h" className={sectionTitle}>
          {t('room.notify.sectionTitle')}
        </h2>
        <div className={`${card} flex flex-col gap-5 py-5`}>
          <TelegramConnect roomToken={token} />
          <PushToggle roomToken={token} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''} />
        </div>
      </section>

      <section aria-labelledby="requests-h" className="flex flex-col gap-2">
        <h2 id="requests-h" className={sectionTitle}>
          {t('room.requestsTitle')}
        </h2>
        {inbox.requests.length === 0 ? (
          <p className={`${card} py-4 text-ink-muted`}>{t('room.requestsEmpty')}</p>
        ) : (
          <ul className={card}>
            {inbox.requests.map((r) => (
              <li key={r.id} className={item}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-lg font-bold">
                    {t(`kiosk.services.items.${r.category}.label`)}
                    {r.quantity ? <span className="tabular-nums"> × {r.quantity}</span> : null}
                  </span>
                  <RequestStatusBadge status={r.status} />
                </div>
                {r.notes ? <p className="whitespace-pre-wrap text-ink-muted">{r.notes}</p> : null}
                {r.status === 'cancelled' ? <p className="font-bold text-danger">{t('room.cancelledNote')}</p> : null}
                <p className="text-sm text-ink-muted">{t('room.updated', { time: format.relativeTime(new Date(r.updatedAt), now) })}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reminders-h" className="flex flex-col gap-2">
        <h2 id="reminders-h" className={sectionTitle}>
          {t('room.remindersTitle')}
        </h2>
        {reminders.length === 0 ? (
          <p className={`${card} py-4 text-ink-muted`}>{t('room.remindersEmpty')}</p>
        ) : (
          <ul className={card}>
            {reminders.map(({ id, event }) => {
              const ended = isEventEnded(event, now);
              return (
                <li key={id} className={`${item} ${ended ? 'text-ink-muted' : ''}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-bold">{event.title}</span>
                    {ended ? <span className="rounded-full border-2 border-ink/40 px-2 text-sm">{t('room.endedTag')}</span> : null}
                  </div>
                  <p>
                    {format.dateTime(new Date(event.startsAt), EVENT_TIME_FORMAT)}
                    {event.venue ? ` · ${event.venue}` : null}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {inbox.balance.totalMyr > 0 ? (
        <section aria-labelledby="charges-h" className="flex flex-col gap-2">
          <h2 id="charges-h" className={sectionTitle}>
            {t('room.chargesTitle')}
          </h2>
          <ul className={card}>
            {inbox.balance.lines.map((line, i) => (
              <li key={i} className="flex justify-between gap-4 border-b-2 border-ink/15 py-3 last:border-b-0">
                <span>{line.name}</span>
                <span className="tabular-nums">{format.number(line.amountMyr, MONEY_FORMAT)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between gap-4 px-5 py-2 text-lg font-bold">
            <span>{t('room.chargesTotal')}</span>
            <span className="tabular-nums">MYR {format.number(inbox.balance.totalMyr, MONEY_FORMAT)}</span>
          </p>
          <p className="text-sm text-ink-muted">{t('room.chargesHint')}</p>
        </section>
      ) : null}
    </main>
    </div>
  );
}
