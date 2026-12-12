import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { AIRPORT_KEYS, type AirportKey } from '@/lib/maps/airports';

/** Segmented airport choice; the selected one is filled and says "Selected" (spec §5.4). */
export async function AirportPicker({ value }: { value: AirportKey }) {
  const t = await getTranslations('kiosk.rides');
  return (
    <div role="group" aria-label={t('airportsLabel')} className="grid grid-cols-3 gap-3">
      {AIRPORT_KEYS.map((k) => {
        const on = k === value;
        return (
          <Link
            key={k}
            href={`/kiosk/rides?airport=${k}`}
            replace
            scroll={false}
            aria-current={on ? 'page' : undefined}
            className={`press press-tile flex min-h-24 flex-col justify-center gap-1 rounded-tile px-4 py-3 text-start ${on ? 'bg-ink text-cream' : 'bg-cream'}`}
          >
            {on ? <span className="text-[13px] font-extrabold tracking-wide text-butter uppercase">{t('selected')}</span> : null}
            <span className="text-kiosk-small leading-tight font-bold">{t(`airports.${k}`)}</span>
          </Link>
        );
      })}
    </div>
  );
}
