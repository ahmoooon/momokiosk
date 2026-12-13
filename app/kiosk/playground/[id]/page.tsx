import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { LiveRefresh } from '@/components/realtime/LiveRefresh';
import { AvailabilityBadge, FeeText, SampleBadge } from '@/components/kiosk/playground/EventMeta';
import { PlaygroundBack, ReminderAction } from '@/components/kiosk/playground/ReminderAction';
import { buttonClass } from '@/components/ui/Button';
import Image from 'next/image';
import { PHOTOS } from '@/lib/photos';
import { QrCode } from '@/components/ui/QrCode';
import { getEvent } from '@/lib/db/events';
import { localiseEvents } from '@/lib/i18n/content-server';
import { EVENT_TIME_FORMAT } from '@/lib/i18n/format';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { EVENTS_TOPIC } from '@/lib/realtime/channels';
import { isEventEnded } from '@/lib/rules/events';
import { KioskPage } from '@/components/kiosk/KioskPage';
import { NavLink } from '@/components/kiosk/NavLink';

/** One Playground event: details, "Remind me", and registration by QR (M2 spec §6.3). */
export default async function PlaygroundEventPage({ params }: PageProps<'/kiosk/playground/[id]'>) {
  const { id } = await params;
  const [t, format, found, l] = await Promise.all([getTranslations('kiosk.playground'), getFormatter(), getEvent(id), getLocale()]);
  const event = found ? (await localiseEvents([found], isLocale(l) ? l : DEFAULT_LOCALE))[0] : null;

  if (!event) {
    return (
      <div className="flex flex-col items-start gap-8">
        <LiveRefresh topic={EVENTS_TOPIC} />
        <PlaygroundBack />
        <p role="alert" className="text-kiosk-title font-semibold">
          {t('gone')}
        </p>
        <NavLink dir="back" href="/kiosk/playground" className={buttonClass('primary', 'kiosk')}>
          {t('backToList')}
        </NavLink>
      </div>
    );
  }

  const ended = isEventEnded(event, new Date());
  const canRegister = !ended && event.registrationUrl && event.availability !== 'full';
  const row = 'flex flex-col gap-1 border-b-2 border-ink/15 py-4 last:border-b-0';
  const label = 'text-kiosk-small text-ink-muted';

  return (
    <KioskPage>
    <article className="flex flex-col gap-8">
      <LiveRefresh topic={EVENTS_TOPIC} />
      <div className="relative aspect-[2/1] w-full overflow-hidden rounded-card border-3 border-ink">
        <Image src={PHOTOS.rooftop.src960} alt="" fill sizes="100vw" className="object-cover" preload />
      </div>
      <div className="flex flex-col items-start gap-3">
        <SampleBadge event={event} />
        <h1 className="text-sign">{event.title}</h1>
        {event.description ? <p className="text-kiosk-body whitespace-pre-wrap">{event.description}</p> : null}
      </div>

      <dl className="flex flex-col rounded-tile border-3 border-ink bg-white px-6 py-1">
        <div className={row}>
          <dt className={label}>{t('when')}</dt>
          <dd className="text-kiosk-body font-semibold">{format.dateTime(new Date(event.startsAt), EVENT_TIME_FORMAT)}</dd>
        </div>
        {event.venue ? (
          <div className={row}>
            <dt className={label}>{t('where')}</dt>
            <dd className="text-kiosk-body">{event.venue}</dd>
          </div>
        ) : null}
        <div className={row}>
          <dt className={label}>{t('price')}</dt>
          <dd className="flex flex-wrap items-center gap-3 text-kiosk-body">
            <FeeText fee={event.feeMyr} />
            <AvailabilityBadge availability={event.availability} />
          </dd>
        </div>
        {event.requirements ? (
          <div className={row}>
            <dt className={label}>{t('requirements')}</dt>
            <dd className="text-kiosk-body whitespace-pre-wrap">{event.requirements}</dd>
          </div>
        ) : null}
      </dl>

      {ended ? (
        <>
          <PlaygroundBack />
          <p className="text-kiosk-body font-semibold text-ink-muted">{t('ended')}</p>
        </>
      ) : (
        <ReminderAction eventId={event.id} />
      )}

      {canRegister ? (
        <section aria-labelledby="register-h" className="flex flex-col gap-4 rounded-tile border-3 border-ink bg-butter p-6">
          <h2 id="register-h" className="text-kiosk-title">
            {t('register')}
          </h2>
          <p className="text-kiosk-body">{t('registerHint')}</p>
          <div className="flex flex-wrap items-center gap-6">
            <QrCode value={event.registrationUrl!} label={t('register')} size={200} />
            <p className="min-w-0 flex-1 text-kiosk-small break-all">{event.registrationUrl}</p>
          </div>
        </section>
      ) : null}
    </article>
    </KioskPage>
  );
}
