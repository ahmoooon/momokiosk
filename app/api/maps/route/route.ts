import { apiError } from '@/lib/api-errors';
import { PLACE_ID, googleLanguage, mapsHandler } from '@/lib/maps/api';
import { computeRoute } from '@/lib/maps/google';
import { hotel } from '@/lib/maps/hotel';
import { TRAVEL_MODE, isRouteMode, toRoute } from '@/lib/maps/route';

/**
 * Route from MoMo's to a place, leaving now (Google's default). No traffic-aware
 * routing: it is a pricier SKU with a smaller free cap. `route: null` when
 * Google has none for the mode.
 */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const id = PLACE_ID.safeParse(params.get('placeId'));
    const mode = params.get('mode');
    if (!id.success || !isRouteMode(mode)) return apiError('invalid_input', 400);
    const raw = await computeRoute({
      origin: { placeId: hotel().placeId },
      destination: { placeId: id.data },
      travelMode: TRAVEL_MODE[mode],
      languageCode: googleLanguage(params.get('lang')),
      regionCode: 'MY',
      units: 'METRIC',
    });
    return Response.json({ route: toRoute(raw, mode) });
  });
}
