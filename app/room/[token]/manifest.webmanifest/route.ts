import { normaliseToken } from '@/lib/ids/tokens';

/** Each room page is its own Home Screen app, so the icon opens this guest's room (needed for iOS web push). */
export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  const token = normaliseToken((await ctx.params).token);
  if (!token) return new Response(null, { status: 404 });
  const url = `/room/${token}`;
  return new Response(
    JSON.stringify({
      name: "MoMo's room",
      short_name: "MoMo's",
      start_url: url,
      scope: url,
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#ffffff',
      icons: [{ src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' }],
    }),
    { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'private, no-store' } },
  );
}
