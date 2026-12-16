/** The kiosk's Home Screen app (was app/manifest.ts; moved so room pages can have their own). */
export function GET() {
  return Response.json(
    {
      name: 'MoMo Access',
      short_name: 'MoMo Access',
      description: "Self-service kiosk for MoMo's Kuala Lumpur (demo).",
      start_url: '/kiosk',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#ffffff',
      theme_color: '#ffffff',
      icons: [{ src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' }],
    },
    { headers: { 'content-type': 'application/manifest+json' } },
  );
}
