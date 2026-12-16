import { after } from 'next/server';
import { apiError } from '@/lib/api-errors';
import { cronKeyMatches } from '@/lib/db/notify';
import { sendDueReminders } from '@/lib/notify/triggers';

/** pg_cron calls this every minute (pg_net, header x-cron-key from cron_keys). Sends after answering. */
export async function POST(request: Request) {
  if (!(await cronKeyMatches('reminders', request.headers.get('x-cron-key')))) return apiError('unauthorized', 401);
  after(() => sendDueReminders().catch((e) => console.error('reminders run failed:', (e as Error).message)));
  return Response.json({ ok: true });
}
