import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { listMalls } from '@/lib/malls/list';
import { googleLanguage, mapsHandler } from '@/lib/maps/api';
import { hotel } from '@/lib/maps/hotel';

const query = z.object({
  openNow: z.enum(['1', '0']).optional(),
  pageToken: z.string().min(1).max(2000).optional(),
});

/** Malls within 20 km of MoMo's, one Google page at a time (spec §5.3). */
export async function GET(request: Request) {
  return mapsHandler(request, async () => {
    const params = new URL(request.url).searchParams;
    const parsed = query.safeParse({ openNow: params.get('openNow') ?? undefined, pageToken: params.get('pageToken') ?? undefined });
    if (!parsed.success) return apiError('invalid_input', 400);
    const input = { openNow: parsed.data.openNow === '1', pageToken: parsed.data.pageToken, lang: googleLanguage(params.get('lang')) };
    return Response.json(await listMalls(input, hotel(), new Date()));
  });
}
