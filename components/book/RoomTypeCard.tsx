import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Placeholder } from '@/components/ui/Placeholder';
import type { RoomTypeOffer } from '@/lib/db/availability';
import { MONEY_FORMAT } from '@/lib/i18n/format';

export function RoomTypeCard({ offer, children }: { offer: RoomTypeOffer; children?: ReactNode }) {
  const t = useTranslations('book');
  const format = useFormatter();
  return (
    <article className="flex flex-col border border-hairline bg-paper">
      <Placeholder className="aspect-[4/3] w-full border-0 border-b" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <h3 className="text-xl font-semibold">{offer.name}</h3>
          <p className="text-sm text-ink-muted">{t('capacity', { count: offer.capacity })}</p>
        </div>
        <p className="text-ink-muted">{offer.description}</p>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          {offer.amenities.map((a) => (
            <li key={a}>{t.has(`amenities.${a}`) ? t(`amenities.${a}` as 'amenities.wifi') : a}</li>
          ))}
        </ul>
        <p className="mt-auto flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-semibold tabular-nums">{t('perNight', { rate: format.number(offer.demoRateMyr, MONEY_FORMAT) })}</span>
          <span className="rounded-full border border-hairline px-2 py-0.5 text-xs font-medium text-ink-muted">{t('demoRate')}</span>
        </p>
        {children}
      </div>
    </article>
  );
}
