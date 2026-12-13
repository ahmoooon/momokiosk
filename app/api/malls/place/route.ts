import { apiError } from '@/lib/api-errors';
import { mallDetail } from '@/lib/malls/place';
import { PLACE_ID, googleLanguage, mapsHandler } from '@/lib/maps/api';
import { hotel } from '@/lib/maps/hotel';

/** The mall page: live details, photos, the drive from MoMo's and our directory snapshot (spec §5.5). */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const id = PLACE_ID.safeParse(params.get('id'));
    if (!id.success) return apiError('invalid_input', 400);
    return Response.json(await mallDetail(id.data, googleLanguage(params.get('lang')), hotel(), new Date()));
  });
}
