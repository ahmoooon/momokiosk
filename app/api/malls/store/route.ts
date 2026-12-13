import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { storeDetail } from '@/lib/malls/place';
import { PLACE_ID, googleLanguage, mapsHandler } from '@/lib/maps/api';
import { hotel } from '@/lib/maps/hotel';

const query = z.object({ id: PLACE_ID, mall: PLACE_ID, q: z.string().trim().min(1).max(60).optional() });

/** One store in (or near) a mall, with its source labels (spec §5.6). */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const parsed = query.safeParse({ id: params.get('id'), mall: params.get('mall'), q: params.get('q') ?? undefined });
    if (!parsed.success) return apiError('invalid_input', 400);
    const { id, mall, q } = parsed.data;
    return Response.json(await storeDetail(id, mall, q ?? null, googleLanguage(params.get('lang')), hotel(), new Date()));
  });
}
