import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { EventBanner } from '@/components/room/EventBanner';
import { RequestStatusBadge } from '@/components/ui/RequestStatusBadge';
import { getInbox } from '@/lib/db/inbox';
import { findByRoomToken } from '@/lib/db/reservations';
import { firstName } from '@/lib/db/stay-rules';
import { normaliseToken } from '@/lib/ids/tokens';
import { DAY_FORMAT, MONEY_FORMAT, dayToDate } from '@/lib/i18n/format';
import { roomTopic } from '@/lib/realtime/topics';
import { isEventEnded } from '@/lib/rules/events';
import { KL_TZ } from '@/lib/time';

export const metadata: Metadata = { robots: { index: false, follow: false } };

const EVENT_TIME = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: KL_TZ } as const;

/**
 * The verified guest's room page (M2 spec §6.4): stay, live request statuses,
 * event reminders and room charges. Read-only: actions happen at the kiosk.
 */
export default async function RoomPage({ params }: PageProps<'/room/[token]'>) {
  const token = normaliseToken((await params).token);
  const stay = token ? await findByRoomToken(token) : null;
  if (!stay || !token) notFound();
  const t = await getTranslations();

  if (stay.status === 'checked_out') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6">
        <p className="text-xl">{t('room.stayEnded')}</p>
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
  const sectionTitle = 'border-b border-ink pb-2 text-xl font-semibold';

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-10 px-6 py-12">
      <LiveRefresh topic={roomTopic(token)} />
      <EventBanner
        nowIso={now.toISOString()}
        events={inbox.reminders.map((r) => ({ id: r.event.id, title: r.event.title, startsAt: r.event.startsAt, endsAt: r.event.endsAt }))}
      />

      <div className="flex flex-col gap-2">
        <p className="text-ink-muted">{t('room.greeting', { firstName: firstName(stay.guestName) })}</p>
        <h1 className="text-5xl font-bold [font-stretch:87.5%]">{t('room.title', { room: stay.roomNumber })}</h1>
        <p className="text-lg">
          {t('room.stay', {
            arrival: format.dateTime(dayToDate(stay.arrival), DAY_FORMAT),
            departure: format.dateTime(dayToDate(stay.departure), DAY_FORMAT),
          })}
        </p>
      </div>

      <section aria-labelledby="requests-h" className="flex flex-col gap-2">
        <h2 id="requests-h" className={sectionTitle}>
          {t('room.requestsTitle')}
        </h2>
        {inbox.requests.length === 0 ? (
          <p className="py-2 text-ink-muted">{t('room.requestsEmpty')}</p>
        ) : (
          <ul>
            {inbox.requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 border-b border-hairline py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-lg font-semibold">
                    {t(`kiosk.services.items.${r.category}.label`)}
                    {r.quantity ? <span className="tabular-nums"> × {r.quantity}</span> : null}
                  </span>
                  <RequestStatusBadge status={r.status} />
                </div>
                {r.notes ? <p className="whitespace-pre-wrap text-ink-muted">{r.notes}</p> : null}
                {r.status === 'cancelled' ? <p className="text-status-cancelled">{t('room.cancelledNote')}</p> : null}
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
          <p className="py-2 text-ink-muted">{t('room.remindersEmpty')}</p>
        ) : (
          <ul>
            {reminders.map(({ id, event }) => {
              const ended = isEventEnded(event, now);
              return (
                <li key={id} className={`flex flex-col gap-1 border-b border-hairline py-4 ${ended ? 'text-ink-muted' : ''}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-semibold">{event.title}</span>
                    {ended ? <span className="text-sm">{t('room.endedTag')}</span> : null}
                  </div>
                  <p>
                    {format.dateTime(new Date(event.startsAt), EVENT_TIME)}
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
          <ul>
            {inbox.balance.lines.map((line, i) => (
              <li key={i} className="flex justify-between gap-4 border-b border-hairline py-3">
                <span>{line.name}</span>
                <span className="tabular-nums">{format.number(line.amountMyr, MONEY_FORMAT)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between gap-4 py-2 font-semibold">
            <span>{t('room.chargesTotal')}</span>
            <span className="tabular-nums">MYR {format.number(inbox.balance.totalMyr, MONEY_FORMAT)}</span>
          </p>
          <p className="text-sm text-ink-muted">{t('room.chargesHint')}</p>
        </section>
      ) : null}
    </main>
  );
}
