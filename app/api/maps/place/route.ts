import { apiError } from '@/lib/api-errors';
import { PLACE_ID, googleLanguage, mapsHandler } from '@/lib/maps/api';
import { placeDetails } from '@/lib/maps/google';
import { hotel } from '@/lib/maps/hotel';
import { toPlaceCard } from '@/lib/maps/place-card';

/** One place for Take Me There, fetched live (Places content is never stored). */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const id = PLACE_ID.safeParse(params.get('id'));
    if (!id.success) return apiError('invalid_input', 400);
    const raw = await placeDetails(id.data, googleLanguage(params.get('lang')));
    return Response.json({ place: toPlaceCard(raw, hotel(), new Date()) });
  });
}
