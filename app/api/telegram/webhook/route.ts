import { timingSafeEqual } from 'node:crypto';
import { logNotification, redeemLinkToken, unlinkChat } from '@/lib/db/notify';
import { findById } from '@/lib/db/reservations';
import { notifyEnv, serverEnv } from '@/lib/env';
import { translatorFor } from '@/lib/notify/messages';
import { sendTelegram } from '@/lib/notify/telegram';
import { normaliseToken } from '@/lib/ids/tokens';

type Update = { message?: { text?: string; chat?: { id?: number }; from?: { language_code?: string } } };

function secretOk(given: string | null): boolean {
  const want = Buffer.from(notifyEnv().TELEGRAM_WEBHOOK_SECRET);
  const got = Buffer.from(given ?? '');
  return want.length === got.length && timingSafeEqual(want, got);
}

async function reply(chatId: number, reservationId: string | null, kind: string, text: string): Promise<void> {
  const { result, error } = await sendTelegram(chatId, text);
  await logNotification({ reservationId, channel: 'telegram', trigger: `reply:${kind}`, status: result, error });
}

/**
 * Telegram calls this for every message to the bot. Only Telegram knows the
 * secret header (set with setWebhook). Always 200 once authenticated, so
 * Telegram doesn't retry.
 */
export async function POST(request: Request) {
  if (!secretOk(request.headers.get('x-telegram-bot-api-secret-token'))) return new Response(null, { status: 401 });
  const update = (await request.json().catch(() => null)) as Update | null;
  const chatId = update?.message?.chat?.id;
  const text = update?.message?.text?.trim() ?? '';
  if (typeof chatId !== 'number') return Response.json({ ok: true });

  try {
    const { t } = await translatorFor((update?.message?.from?.language_code ?? 'en').toLowerCase());
    const start = text.match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/);
    if (start) {
      const linkToken = start[1] ? normaliseToken(start[1]) : null;
      if (!start[1]) {
        await reply(chatId, null, 'howto', t('notify.howto'));
      } else {
        const redeemed = linkToken ? await redeemLinkToken(linkToken, chatId) : ({ ok: false, reason: 'unknown' } as const);
        if (!redeemed.ok) {
          await reply(chatId, null, `rescan-${redeemed.reason}`, t('notify.rescan'));
        } else {
          const stay = await findById(redeemed.reservationId);
          const { t: tg } = await translatorFor(redeemed.locale);
          const url = `${serverEnv().APP_BASE_URL.replace(/\/$/, '')}/room/${stay?.roomToken ?? ''}`;
          await reply(chatId, redeemed.reservationId, 'connected', tg('notify.connected', { room: stay?.roomNumber ?? '', url }));
        }
      }
    } else if (/^\/stop(?:@\w+)?$/.test(text)) {
      await unlinkChat(chatId);
      await reply(chatId, null, 'stopped', t('notify.stopped'));
    } else {
      await reply(chatId, null, 'help', t('notify.help'));
    }
  } catch (e) {
    console.error('telegram webhook failed:', (e as Error).message);
  }
  return Response.json({ ok: true });
}
