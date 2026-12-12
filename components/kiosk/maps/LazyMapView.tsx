'use client';

import dynamic from 'next/dynamic';

/**
 * The map and Google's map script load only when a map screen opens, not with
 * the kiosk's page code. The placeholder keeps the map's size, so nothing jumps.
 */
export const LazyMapView = dynamic(() => import('./MapView').then((m) => m.MapView), {
  ssr: false,
  loading: () => <div data-testid="map-loading" className="h-[clamp(260px,32vh,600px)] animate-pulse rounded-card border-3 border-ink bg-[#e8efe4]" />,
});
