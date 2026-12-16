import { notifyEnv } from '../env.ts';

export type SendResult = 'sent' | 'blocked' | 'gone' | 'failed' | 'fake';
export const isNotifyFake = () => process.env.NOTIFY_FAKE === '1';

/** One Telegram message over plain HTTPS (no SDK). 403 means the guest blocked the bot. */
export async function sendTelegram(chatId: number, text: string): Promise<{ result: SendResult; error?: string }> {
  if (isNotifyFake()) return { result: 'fake' };
  try {
    const res = await fetch(`https://api.telegram.org/bot${notifyEnv().TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { result: 'sent' };
    const body = (await res.json().catch(() => ({}))) as { description?: string };
    return { result: res.status === 403 ? 'blocked' : 'failed', error: `${res.status} ${body.description ?? ''}`.trim() };
  } catch (e) {
    return { result: 'failed', error: (e as Error).message };
  }
}
