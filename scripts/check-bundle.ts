// Scans the client bundle (.next/static) for server secret names or values.
// Prints names only. Run after `npm run build`, before deploying.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { findLeaks } from '../lib/bundle-check.ts';

const SECRET_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SESSION_SECRET',
  'STAFF_PASSWORD',
  'CRON_SECRET',
  'GOOGLE_MAPS_SERVER_KEY',
  'GEMINI_API_KEY',
  'RESEND_API_KEY',
  'GMAIL_APP_PASSWORD',
  'VAPID_PRIVATE_KEY',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_SECRET',
  'DEMO_GUEST_A_EMAIL',
  'DEMO_GUEST_B_EMAIL',
  // Not a secret, but the fake-Google switches for tests must stay server-side (M3 spec §5.7).
  'MAPS_FAKE',
  'AI_FAKE',
];

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(join(dir, e.name)) : Promise.resolve([join(dir, e.name)]))),
  );
  return nested.flat();
}

let paths: string[];
try {
  paths = await walk(join('.next', 'static'));
} catch {
  console.error('No .next/static found. Run `npm run build` first.');
  process.exit(1);
}
const files = await Promise.all(paths.map(async (path) => ({ path, content: await readFile(path, 'utf8') })));
const secrets = Object.fromEntries(SECRET_NAMES.map((n) => [n, process.env[n]]));
const leaks = findLeaks(files, secrets);
if (leaks.length > 0) {
  console.error(`LEAK: ${leaks.join(', ')}`);
  process.exit(1);
}
console.log(`No server secrets in client bundle (${files.length} files scanned)`);
