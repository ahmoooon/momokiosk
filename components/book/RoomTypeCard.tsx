import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { RoomTypeOffer } from '@/lib/db/availability';
import { MONEY_FORMAT } from '@/lib/i18n/format';

/** Room type as a v4 colour block (no licensed room photos exist yet): name and a bed line icon on the fill, details below. */
export function RoomTypeCard({ offer, tone = 'bg-cream', children }: { offer: RoomTypeOffer; tone?: string; children?: ReactNode }) {
  const t = useTranslations('book');
  const format = useFormatter();
  return (
    <article className="flex flex-col overflow-hidden rounded-tile border-3 border-ink bg-white shadow-tile">
      <div data-testid="room-type-block" className={`flex aspect-[2/1] flex-col justify-between border-b-3 border-ink p-5 ${tone}`}>
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-12" fill="none" stroke="#26302a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 36V14M6 28h36v8M42 28v-6a5 5 0 0 0-5-5H22v11" />
          <circle cx="14" cy="22" r="4" />
        </svg>
        <h3 className="text-3xl">{offer.name}</h3>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <p className="text-sm font-bold">{t('capacity', { count: offer.capacity })}</p>
        <p className="text-ink-muted">{offer.description}</p>
        <ul className="flex flex-wrap gap-2 text-sm">
          {offer.amenities.map((a) => (
            <li key={a} className="rounded-full border-2 border-ink/25 px-2.5 py-0.5">
              {t.has(`amenities.${a}`) ? t(`amenities.${a}` as 'amenities.wifi') : a}
            </li>
          ))}
        </ul>
        <p className="mt-auto flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold tabular-nums">{t('perNight', { rate: format.number(offer.demoRateMyr, MONEY_FORMAT) })}</span>
          <span className="rounded-full border-2 border-ink bg-butter px-2 py-0.5 text-xs font-bold">{t('demoRate')}</span>
        </p>
        {children}
      </div>
    </article>
  );
}
