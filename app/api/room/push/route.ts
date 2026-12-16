import { cookies } from 'next/headers';
import { after } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api-errors';
import { deletePushSubscription, logNotification, savePushSubscription } from '@/lib/db/notify';
import { findByRoomToken } from '@/lib/db/reservations';
import { LOCALE_COOKIE, isLocale } from '@/lib/i18n/locales';
import { normaliseToken } from '@/lib/ids/tokens';
import { translatorFor } from '@/lib/notify/messages';
import { sendPush } from '@/lib/notify/push';

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith('https://').max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
const postSchema = z.object({ roomToken: z.string().max(64), subscription: subscriptionSchema });
const deleteSchema = z.object({ roomToken: z.string().max(64), endpoint: z.string().max(1000) });

async function stayFor(roomToken: string) {
  const token = normaliseToken(roomToken);
  if (!token) return null;
  const stay = await findByRoomToken(token);
  return stay && stay.status === 'checked_in' ? stay : null;
}

/** Room page → save this phone's push subscription for the stay, then confirm with one push. */
export async function POST(request: Request) {
  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !normaliseToken(parsed.data.roomToken)) return apiError('invalid_input', 400);
  try {
    const stay = await stayFor(parsed.data.roomToken);
    if (!stay) return apiError('not_found', 404);
    const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    const locale = isLocale(cookie) ? cookie : 'en';
    const { endpoint, keys } = parsed.data.subscription;
    await savePushSubscription({ reservationId: stay.id, endpoint, p256dh: keys.p256dh, auth: keys.auth, locale });
    after(async () => {
      const { t } = await translatorFor(locale);
      const { result, error } = await sendPush(
        { endpoint, p256dh: keys.p256dh, auth: keys.auth },
        { title: t('notify.title'), body: t('notify.pushOn', { room: stay.roomNumber }), url: `/room/${stay.roomToken}` },
      );
      await logNotification({ reservationId: stay.id, channel: 'push', trigger: 'push_on', status: result, error });
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    console.error('push subscribe failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}

/** Room page → "Turn off" on this phone. */
export async function DELETE(request: Request) {
  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !normaliseToken(parsed.data.roomToken)) return apiError('invalid_input', 400);
  try {
    const stay = await stayFor(parsed.data.roomToken);
    if (!stay) return apiError('not_found', 404);
    await deletePushSubscription({ endpoint: parsed.data.endpoint, reservationId: stay.id });
    return Response.json({ ok: true });
  } catch (e) {
    console.error('push unsubscribe failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
