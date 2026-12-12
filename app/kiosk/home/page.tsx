import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BellIcon } from '@/components/icons/BellIcon';
import { BurgerIcon } from '@/components/icons/BurgerIcon';
import { ChatIcon } from '@/components/icons/ChatIcon';
import { DoorInIcon } from '@/components/icons/DoorInIcon';
import { DoorOutIcon } from '@/components/icons/DoorOutIcon';
import { KeyIcon } from '@/components/icons/KeyIcon';
import { MapPinIcon } from '@/components/icons/MapPinIcon';
import { PaletteIcon } from '@/components/icons/PaletteIcon';
import { TaxiIcon } from '@/components/icons/TaxiIcon';
import { Tile } from '@/components/ui/Tile';

const TILES = [
  { key: 'services', hue: 'bg-hue-services', icon: <BellIcon />, href: '/kiosk/services' },
  { key: 'ai', hue: 'bg-hue-ai', icon: <ChatIcon /> },
  { key: 'bigBuns', hue: 'bg-hue-bigbuns', icon: <BurgerIcon /> },
  { key: 'playground', hue: 'bg-hue-playground', icon: <PaletteIcon />, href: '/kiosk/playground' },
  { key: 'discover', hue: 'bg-hue-discover', icon: <MapPinIcon /> },
  { key: 'transport', hue: 'bg-hue-transport', icon: <TaxiIcon /> },
  { key: 'room', hue: 'bg-hue-room', icon: <KeyIcon />, href: '/kiosk/room' },
] as const;

/** Black sign plate: the two primary journeys. */
function SignPlate({ href, label, hint, icon }: { href: string; label: string; hint: string; icon: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-[clamp(11rem,22vw,15rem)] flex-col justify-between gap-6 bg-ink p-[clamp(1.25rem,2.5vw,2rem)] text-paper transition-colors duration-150 active:bg-pressed hover:bg-pressed"
    >
      <span className="size-[clamp(2.5rem,5vw,3.5rem)] rtl:-scale-x-100">{icon}</span>
      <span className="flex flex-col gap-2">
        <span className="text-sign font-bold [font-stretch:87.5%]">{label}</span>
        <span className="text-kiosk-small text-paper/80">{hint}</span>
      </span>
    </Link>
  );
}

export default function Dashboard() {
  const t = useTranslations('kiosk.home');
  return (
    <div className="flex flex-col gap-[clamp(2rem,4vw,3rem)]">
      <h1 className="text-kiosk-title font-semibold [font-stretch:87.5%]">{t('title')}</h1>
      <div className="grid grid-cols-2 gap-2">
        <SignPlate href="/kiosk/check-in" label={t('checkIn')} hint={t('checkInHint')} icon={<DoorInIcon />} />
        <SignPlate href="/kiosk/check-out" label={t('checkOut')} hint={t('checkOutHint')} icon={<DoorOutIcon />} />
      </div>
      <section className="flex flex-col gap-4">
        <h2 className="border-b border-ink pb-3 text-kiosk-body font-semibold">{t('servicesLabel')}</h2>
        <ul aria-label={t('servicesLabel')} className="grid grid-cols-2 gap-2">
          {TILES.map((tile) => (
            <li key={tile.key}>
              {'href' in tile ? (
                <Tile icon={tile.icon} hueClass={tile.hue} label={t(`tiles.${tile.key}`)} href={tile.href} />
              ) : (
                <Tile icon={tile.icon} hueClass={tile.hue} label={t(`tiles.${tile.key}`)} note={t('availableSoon')} disabled />
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
