import { apiError } from '@/lib/api-errors';
import { MapsUnavailable, photoUri } from '@/lib/maps/google';

const NAME = /^places\/[A-Za-z0-9_-]{6,200}\/photos\/[A-Za-z0-9_-]{6,1000}$/;

/**
 * A place photo for an <img>: 302 to Google's short-lived photo URL, so the
 * server key never reaches the browser. Images can't send the device header,
 * so this route is not device-limited; it only serves names from a search.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const name = params.get('name') ?? '';
  const width = Math.min(Math.max(Number(params.get('w')) || 480, 100), 960);
  if (!NAME.test(name)) return apiError('invalid_input', 400);
  try {
    const uri = await photoUri(name, width);
    return new Response(null, { status: 302, headers: { location: uri, 'cache-control': 'private, max-age=3000' } });
  } catch (e) {
    if (e instanceof MapsUnavailable) return apiError('maps_unavailable', 503);
    console.error('maps photo failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
