import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { isStaff } from '@/lib/auth/staff-session';
import { registerRateHit } from '@/lib/db/rate-limits';
import { directorySources } from '@/lib/malls/directories';
import { defaultDeps, importDirectory } from '@/lib/malls/import';
import { isMapsFake } from '@/lib/maps/google';

const Body = z.object({ placeId: z.string().min(1).max(200) });

/** One Re-import per mall every two minutes, so a double tap can't hammer the mall's website. */
const IMPORT_WINDOW_S = 120;

/**
 * Staff re-import one official mall directory (M6 spec §5.8). A failed import
 * keeps the saved list and says why (409 import_failed).
 */
export async function POST(request: Request) {
  if (!(await isStaff())) return apiError('unauthorized', 401);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError('invalid_input', 400);
  const src = directorySources(isMapsFake()).find((s) => s.placeId === body.data.placeId);
  if (!src) return apiError('not_found', 404);
  try {
    const wait = await registerRateHit(`mall-import:${src.placeId}`, 1, IMPORT_WINDOW_S);
    if (wait > 0) return apiError('rate_limited', 429, { retryAfterSec: wait });
    const result = await importDirectory(src, defaultDeps());
    if (!result.ok) return apiError('import_failed', 409, { reason: result.error });
    return Response.json({ count: result.count });
  } catch (e) {
    console.error('mall import failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
