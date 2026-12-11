import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MoMo Access',
    short_name: 'MoMo Access',
    description: "Self-service kiosk for MoMo's Kuala Lumpur (demo).",
    start_url: '/kiosk',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [{ src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' }],
  };
}
