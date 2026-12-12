'use client';

import { AdvancedMarker, APIProvider, Map, Polyline, useMap } from '@vis.gl/react-google-maps';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo } from 'react';
import type { LatLng } from '@/lib/maps/place-card';
import { decodePolyline } from '@/lib/maps/polyline';

/** `label` replaces the number (Take Me There marks its single destination with a flag). */
export type MapPin = { n: number; id: string; name: string; location: LatLng; label?: string };

type Props = {
  /** Tests: draw a static stand-in, never load Google's script. */
  fake: boolean;
  hotel: LatLng;
  pins: MapPin[];
  activeId?: string | null;
  onPin?: (id: string) => void;
  polyline?: string | null;
  className?: string;
};

const BROWSER_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? '';

function HotelMark() {
  const t = useTranslations('kiosk.discover');
  return (
    <span className="flex items-center gap-1 rounded-full border-3 border-ink bg-butter py-1 ps-1.5 pe-3 text-[15px] font-extrabold shadow-small" translate="no">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="#26302a">
        <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" />
      </svg>
      {t('hotel')}
    </span>
  );
}

function PinMark({ pin, active, onPin }: { pin: MapPin; active: boolean; onPin?: (id: string) => void }) {
  const t = useTranslations('kiosk.discover');
  return (
    <button
      type="button"
      data-testid={`pin-${pin.n}`}
      aria-label={t('pin', { n: pin.n, name: pin.name })}
      aria-pressed={active}
      onClick={() => onPin?.(pin.id)}
      className={`grid size-11 place-items-center rounded-full border-3 text-[17px] font-extrabold tabular-nums transition-transform duration-150 ${
        active ? 'scale-125 border-ink bg-peach text-ink' : 'border-cream bg-ink text-cream'
      }`}
    >
      {pin.label ?? pin.n}
    </button>
  );
}

/** Fits the map to MoMo's, the pins and the route whenever they change. */
function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap();
  useEffect(() => {
    if (!map || points.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    for (const p of points) bounds.extend(p);
    map.fitBounds(bounds, 56);
  }, [map, points]);
  return null;
}

/** Equirectangular stand-in used in tests: same pins and buttons, no Google. */
function StandIn({ hotel, pins, activeId, onPin, route }: Omit<Props, 'fake' | 'polyline' | 'className'> & { route: LatLng[] }) {
  const pts = [hotel, ...pins.map((p) => p.location), ...route];
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const pos = (p: LatLng) => ({
    left: `${8 + (84 * (p.lng - minLng)) / (maxLng - minLng || 1)}%`,
    top: `${8 + (84 * (maxLat - p.lat)) / (maxLat - minLat || 1)}%`,
  });
  return (
    <div data-testid="map-standin" className="relative size-full bg-[#e8efe4]">
      {route.length > 1 ? (
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline
            data-testid="route-line"
            points={route.map((p) => `${parseFloat(pos(p).left)},${parseFloat(pos(p).top)}`).join(' ')}
            fill="none"
            stroke="#26302a"
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
      <div className="absolute -translate-x-1/2 -translate-y-1/2" style={pos(hotel)}>
        <HotelMark />
      </div>
      {pins.map((pin) => (
        <div key={pin.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={pos(pin.location)}>
          <PinMark pin={pin} active={pin.id === activeId} onPin={onPin} />
        </div>
      ))}
    </div>
  );
}

/**
 * The shared map (spec §5.2): MoMo's is the butter star, results are numbered
 * ink pins matching the numbered cards. Uses the referrer-restricted browser key.
 */
export function MapView({ fake, hotel, pins, activeId = null, onPin, polyline = null, className = '' }: Props) {
  const t = useTranslations('kiosk.discover');
  const route = useMemo(() => (polyline ? decodePolyline(polyline) : []), [polyline]);
  const points = useMemo(() => [hotel, ...pins.map((p) => p.location), ...route], [hotel, pins, route]);
  return (
    <div role="region" aria-label={t('map')} className={`relative overflow-hidden rounded-card border-3 border-ink ${className}`}>
      {fake ? (
        <StandIn hotel={hotel} pins={pins} activeId={activeId} onPin={onPin} route={route} />
      ) : (
        <APIProvider apiKey={BROWSER_KEY}>
          <Map
            mapId="DEMO_MAP_ID"
            defaultCenter={hotel}
            defaultZoom={15}
            gestureHandling="greedy"
            disableDefaultUI
            clickableIcons={false}
            className="size-full"
          >
            <FitBounds points={points} />
            {polyline ? <Polyline encodedPath={polyline} strokeColor="#26302a" strokeWeight={6} strokeOpacity={0.85} /> : null}
            <AdvancedMarker position={hotel} zIndex={1}>
              <HotelMark />
            </AdvancedMarker>
            {pins.map((pin) => (
              <AdvancedMarker key={pin.id} position={pin.location} zIndex={pin.id === activeId ? 3 : 2}>
                <PinMark pin={pin} active={pin.id === activeId} onPin={onPin} />
              </AdvancedMarker>
            ))}
          </Map>
        </APIProvider>
      )}
    </div>
  );
}
