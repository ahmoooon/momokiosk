import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { brandSearch } from '@/lib/malls/brand';
import { PLACE_ID, googleLanguage, mapsHandler } from '@/lib/maps/api';
import { hotel } from '@/lib/maps/hotel';

const query = z.object({
  q: z.string().trim().min(1).max(60),
  mall: PLACE_ID.optional(),
  pageToken: z.string().min(1).max(2000).optional(),
});

/** Where a brand is: across malls within 20 km, or inside one mall (spec §5.4). */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const parsed = query.safeParse({
      q: params.get('q') ?? undefined,
      mall: params.get('mall') ?? undefined,
      pageToken: params.get('pageToken') ?? undefined,
    });
    if (!parsed.success) return apiError('invalid_input', 400);
    const { q, mall, pageToken } = parsed.data;
    return Response.json(await brandSearch({ q, mallId: mall, pageToken, lang: googleLanguage(params.get('lang')) }, hotel()));
  });
}
