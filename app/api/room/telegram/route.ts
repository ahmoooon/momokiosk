import { cookies } from 'next/headers';
import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { createLinkToken } from '@/lib/db/notify';
import { findByRoomToken } from '@/lib/db/reservations';
import { notifyEnv } from '@/lib/env';
import { LOCALE_COOKIE, isLocale } from '@/lib/i18n/locales';
import { normaliseToken } from '@/lib/ids/tokens';

const bodySchema = z.object({ roomToken: z.string().max(64) });

/** Room page → a one-time Telegram link (15 minutes) for this stay, in the guest's language. */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const token = parsed.success ? normaliseToken(parsed.data.roomToken) : null;
  if (!token) return apiError('invalid_input', 400);
  try {
    const stay = await findByRoomToken(token);
    if (!stay || stay.status !== 'checked_in') return apiError('not_found', 404);
    const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    const linkToken = await createLinkToken(stay.id, isLocale(cookie) ? cookie : 'en');
    const bot = notifyEnv().TELEGRAM_BOT_USERNAME.replace(/^@/, '');
    return Response.json({ url: `https://t.me/${bot}?start=${linkToken}` });
  } catch (e) {
    console.error('telegram link failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
