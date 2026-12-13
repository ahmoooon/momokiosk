import { apiError } from '@/lib/api-errors';
import { PLACE_ID, googleLanguage, mapsHandler } from '@/lib/maps/api';
import { hotel } from '@/lib/maps/hotel';
import { isRouteMode, routeFromHotel } from '@/lib/maps/route';

/** Route from MoMo's to a place, leaving now. `route: null` when Google has none for the mode. */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const id = PLACE_ID.safeParse(params.get('placeId'));
    const mode = params.get('mode');
    if (!id.success || !isRouteMode(mode)) return apiError('invalid_input', 400);
    return Response.json({ route: await routeFromHotel(hotel().placeId, id.data, mode, googleLanguage(params.get('lang'))) });
  });
}
