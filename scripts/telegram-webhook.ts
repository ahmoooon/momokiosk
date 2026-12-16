// Points the Telegram bot at the production webhook, with the secret header Telegram
export {};
// will send back. Run once after the first M9 deploy. Prints yes/no only, never values.
const PROD_WEBHOOK = 'https://momoaikiosk.vercel.app/api/telegram/webhook';

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
if (!token || !secret) {
  console.error('TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET must be set.');
  process.exit(1);
}
const api = (method: string, body?: object) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  }).then((r) => r.json() as Promise<{ ok: boolean; result?: { url?: string; last_error_message?: string } }>);

const set = await api('setWebhook', { url: PROD_WEBHOOK, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true });
console.log(`setWebhook ok: ${set.ok ? 'yes' : 'no'}`);
const info = await api('getWebhookInfo');
console.log(`webhook points at production: ${info.result?.url === PROD_WEBHOOK ? 'yes' : 'no'}`);
if (info.result?.last_error_message) console.log(`last Telegram delivery error: ${info.result.last_error_message}`);
process.exit(set.ok && info.result?.url === PROD_WEBHOOK ? 0 : 1);
