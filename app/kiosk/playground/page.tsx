import { getFormatter, getTranslations } from 'next-intl/server';
import { NavLink } from '@/components/kiosk/NavLink';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { AvailabilityBadge, FeeText, SampleBadge } from '@/components/kiosk/playground/EventMeta';
import { Placeholder } from '@/components/ui/Placeholder';
import { listUpcomingEvents } from '@/lib/db/events';
import { EVENT_TIME_FORMAT } from '@/lib/i18n/format';
import { EVENTS_TOPIC } from '@/lib/realtime/channels';
import { KioskPage } from '@/components/kiosk/KioskPage';

/** The Playground: upcoming hotel events, soonest first (M2 spec §6.3). */
export default async function PlaygroundPage() {
  const [t, format, events] = await Promise.all([getTranslations('kiosk.playground'), getFormatter(), listUpcomingEvents(new Date())]);

  return (
    <KioskPage>
    <div className="flex flex-col gap-8">
      <LiveRefresh topic={EVENTS_TOPIC} />
      <div className="flex flex-col gap-3">
        <h1 className="text-sign font-bold [font-stretch:87.5%]">{t('title')}</h1>
        <p className="text-kiosk-body text-ink-muted">{t('intro')}</p>
      </div>
      {events.length === 0 ? (
        <p className="border-t border-ink py-6 text-kiosk-body text-ink-muted">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col border-t border-ink">
          {events.map((e) => (
            <li key={e.id} className="border-b border-hairline">
              <NavLink
                href={`/kiosk/playground/${e.id}`}
                dir="forward"
                className="flex min-h-14 gap-5 py-5 transition-colors duration-150 active:bg-surface hover:bg-surface"
              >
                <Placeholder className="aspect-square w-[clamp(5.5rem,14vw,8rem)] shrink-0 text-xs" />
                <span className="flex min-w-0 flex-col gap-2">
                  <span className="text-kiosk-body font-semibold">{e.title}</span>
                  <span className="text-kiosk-small text-ink-muted">
                    {format.dateTime(new Date(e.startsAt), EVENT_TIME_FORMAT)}
                    {e.venue ? `, ${e.venue}` : null}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-kiosk-small">
                    <FeeText fee={e.feeMyr} />
                    <AvailabilityBadge availability={e.availability} />
                    <SampleBadge event={e} />
                  </span>
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
    </KioskPage>
  );
}
