import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { googleLanguage, mapsHandler } from '@/lib/maps/api';
import { CATEGORIES, searchRequest } from '@/lib/maps/categories';
import { searchNearby, searchText } from '@/lib/maps/google';
import { hotel } from '@/lib/maps/hotel';
import { toPlaceCard } from '@/lib/maps/place-card';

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
    const h = hotel();
    const openNow = parsed.data.openNow === '1';
    const req = searchRequest({ cat: parsed.data.cat, q: parsed.data.q, openNow, lang: googleLanguage(params.get('lang')) }, h);
    const raw = req.kind === 'text' ? await searchText(req.body) : await searchNearby(req.body);
    const now = new Date();
    const places = (raw.places ?? [])
      .map((p) => toPlaceCard(p, h, now))
      .filter((p) => !openNow || p.openNow === true)
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 10);
    return Response.json({ places });
  });
}
