import { getTranslations } from 'next-intl/server';
import { QrCode } from '@/components/ui/QrCode';
import { HOTEL_NAME } from '@/lib/maps/hotel';

/** Official links only (no Grab deep link prefills a trip; research 2026-12-13). */
const GRAB_URL = 'https://www.grab.com/my/transport/';
const APP_STORE_URL = 'https://apps.apple.com/my/app/grab-taxi-ride-food-delivery/id647268330';
const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.grabtaxi.passenger';

/**
 * Grab guidance (spec §5.4): the guest books in their own app. Nothing here
 * books, opens Grab or estimates a fare.
 */
export async function GrabGuide({ dropOff }: { dropOff: string }) {
  const t = await getTranslations('kiosk.rides.grab');
  const steps = t.raw('steps') as string[];
  const qr = (value: string, label: string) => (
    <figure className="m-0 flex flex-col items-center gap-2 text-center text-kiosk-small font-bold">
      <QrCode value={value} label={label} size={150} />
      <figcaption>{label}</figcaption>
    </figure>
  );
  return (
    <section aria-labelledby="grab-title" className="flex flex-col gap-5 rounded-card border-3 border-ink bg-sage p-6">
      <h2 id="grab-title" className="text-kiosk-title font-bold">
        {t('title')}
      </h2>
      <p className="text-kiosk-body">{t('note')}</p>
      <ol className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-4 text-kiosk-body">
            <span className="grid size-10 flex-none place-items-center rounded-full bg-ink font-extrabold text-cream">{i + 1}</span>
            <span className="pt-1">{s}</span>
          </li>
        ))}
      </ol>
      <dl className="grid gap-2 rounded-tile border-3 border-ink bg-cream px-5 py-4 text-kiosk-small">
        <div className="flex gap-3">
          <dt className="w-24 flex-none font-bold">{t('pickup')}</dt>
          <dd translate="no">{HOTEL_NAME}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-24 flex-none font-bold">{t('dropOff')}</dt>
          <dd>{dropOff}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap justify-around gap-5">
        {qr(GRAB_URL, t('grabQr'))}
        {qr(dropOff, t('dropOffQr'))}
      </div>
      <h3 className="text-kiosk-body font-bold">{t('getApp')}</h3>
      <div className="flex flex-wrap justify-around gap-5">
        {qr(APP_STORE_URL, t('appStore'))}
        {qr(GOOGLE_PLAY_URL, t('googlePlay'))}
      </div>
    </section>
  );
}
