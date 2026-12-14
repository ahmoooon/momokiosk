import { getFormatter, getTranslations } from 'next-intl/server';
import { throwIfTestFault } from '@/lib/test-fault';
import { NavLink } from '@/components/kiosk/NavLink';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { AvailabilityBadge, FeeText, SampleBadge } from '@/components/kiosk/playground/EventMeta';
import Image from 'next/image';
import { PHOTOS } from '@/lib/photos';
import { getLocale } from 'next-intl/server';
import { listUpcomingEvents } from '@/lib/db/events';
import { localiseEvents } from '@/lib/i18n/content-server';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { EVENT_TIME_FORMAT } from '@/lib/i18n/format';
import { EVENTS_TOPIC } from '@/lib/realtime/channels';
import { KioskPage } from '@/components/kiosk/KioskPage';

/** The Playground: upcoming hotel events, soonest first (M2 spec §6.3). */
export default async function PlaygroundPage() {
  await throwIfTestFault('playground');
  const [t, format, raw, l] = await Promise.all([getTranslations('kiosk.playground'), getFormatter(), listUpcomingEvents(new Date()), getLocale()]);
  const events = await localiseEvents(raw, isLocale(l) ? l : DEFAULT_LOCALE);

  return (
    <KioskPage>
    <div className="flex flex-col gap-8">
      <LiveRefresh topic={EVENTS_TOPIC} />
      <div className="flex flex-col gap-3">
        <h1 className="text-sign">{t('title')}</h1>
        <p className="text-kiosk-body text-ink-muted">{t('intro')}</p>
      </div>
      {events.length === 0 ? (
        <p className="rounded-tile border-3 border-ink bg-white p-6 text-kiosk-body">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {events.map((e) => (
            <li key={e.id} className="hv flex">
              <NavLink
                href={`/kiosk/playground/${e.id}`}
                dir="forward"
                className="press press-tile flex min-h-14 flex-1 gap-5 rounded-tile bg-white p-3 pe-5"
              >
                <span className="relative aspect-square w-[clamp(5.5rem,14vw,8rem)] shrink-0 overflow-hidden rounded-[16px] border-2 border-ink">
                  <Image src={PHOTOS.rooftop.src500} alt="" fill sizes="128px" className="object-cover" />
                </span>
                <span className="flex min-w-0 flex-col justify-center gap-2">
                  <span className="font-display text-kiosk-body font-extrabold">{e.title}</span>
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
