import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { googleLanguage, mapsHandler } from '@/lib/maps/api';
import { CATEGORIES } from '@/lib/maps/categories';
import { hotel } from '@/lib/maps/hotel';
import { searchPlaces } from '@/lib/maps/search';

const query = z.object({
  cat: z.enum(CATEGORIES).optional(),
  q: z.string().max(100).optional(),
  openNow: z.enum(['1', '0']).optional(),
});

/** Discover search (spec §5.5): a chip or typed text, around MoMo's, nearest first. */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const parsed = query.safeParse({
      cat: params.get('cat') ?? undefined,
      q: params.get('q') ?? undefined,
      openNow: params.get('openNow') ?? undefined,
    });
    if (!parsed.success) return apiError('invalid_input', 400);
    const openNow = parsed.data.openNow === '1';
    const input = { cat: parsed.data.cat, q: parsed.data.q, openNow, lang: googleLanguage(params.get('lang')) };
    const places = await searchPlaces(input, hotel(), new Date());
    return Response.json({ places });
  });
}
