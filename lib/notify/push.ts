import { sendNotification, setVapidDetails } from 'web-push';
import { notifyEnv } from '../env.ts';
import { isNotifyFake, type SendResult } from './telegram.ts';

let ready = false;

/** One web push. 404/410 means the subscription is gone (uninstalled or revoked). */
export async function sendPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: { title: string; body: string; url: string },
): Promise<{ result: SendResult; error?: string }> {
  if (isNotifyFake()) return { result: 'fake' };
  try {
    if (!ready) {
      const env = notifyEnv();
      setVapidDetails(env.VAPID_SUBJECT, env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
      ready = true;
    }
    await sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 3600, timeout: 8000 });
    return { result: 'sent' };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    return { result: status === 404 || status === 410 ? 'gone' : 'failed', error: `${status ?? ''} ${(e as Error).message}`.trim() };
  }
}
