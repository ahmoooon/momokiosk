import { createHash, timingSafeEqual } from 'node:crypto';
import { getServiceClient } from '@/lib/db/client';
import { serverEnv } from '@/lib/env';

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Daily Vercel Cron ping so the free Supabase project is not paused for inactivity. */
export async function GET(request: Request) {
  const given = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${serverEnv().CRON_SECRET}`;
  if (!timingSafeEqual(digest(given), digest(expected))) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const { error } = await getServiceClient().from('room_types').select('id').limit(1);
  if (error) {
    console.error('keep-alive query failed:', error.code);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
  return Response.json({ ok: true });
}
