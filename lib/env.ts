import { z } from 'zod';

type Env = Record<string, string | undefined>;

/** Environment variable NAMES, grouped by the milestone that first needs them. */
export const ENV_GROUPS = {
  M1: [
    'APP_BASE_URL',
    'SESSION_SECRET',
    'STAFF_PASSWORD',
    'CRON_SECRET',
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'DEMO_GUEST_A_NAME',
    'DEMO_GUEST_A_EMAIL',
    'DEMO_GUEST_B_NAME',
    'DEMO_GUEST_B_EMAIL',
  ],
  M3: [
    'GOOGLE_MAPS_SERVER_KEY',
    'NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY',
    'HOTEL_PLACE_ID',
    'HOTEL_LAT',
    'HOTEL_LNG',
  ],
  M4: ['GEMINI_API_KEY'],
  M9: [
    'GMAIL_USER',
    'GMAIL_APP_PASSWORD',
    'NEXT_PUBLIC_VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_SUBJECT',
    'TELEGRAM_BOT_TOKEN',
    'TELEGRAM_BOT_USERNAME',
    'TELEGRAM_WEBHOOK_SECRET',
  ],
} as const;

export function missingEnvNames(env: Env, names: readonly string[]): string[] {
  return names.filter((name) => !env[name] || env[name]!.trim() === '');
}

/** Startup rule from the brief. Messages name variables only, never values. */
export function sessionSecretProblems(env: Env): string[] {
  const problems: string[] = [];
  const secret = env.SESSION_SECRET ?? '';
  if (secret.length < 32) problems.push('SESSION_SECRET must be at least 32 characters');
  if (secret !== '' && secret === env.STAFF_PASSWORD) {
    problems.push('SESSION_SECRET must differ from STAFF_PASSWORD');
  }
  return problems;
}

const m1Schema = z.object(
  Object.fromEntries(ENV_GROUPS.M1.map((name) => [name, z.string().trim().min(1)])) as Record<
    (typeof ENV_GROUPS.M1)[number],
    z.ZodString
  >,
);

export type M1Env = Record<(typeof ENV_GROUPS.M1)[number], string>;

let cached: M1Env | null = null;

/** Lazily parsed M1 server env. Throws naming the missing variables only. */
export function serverEnv(): M1Env {
  if (cached) return cached;
  const missing = missingEnvNames(process.env, ENV_GROUPS.M1);
  if (missing.length > 0) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  cached = m1Schema.parse(process.env) as M1Env;
  return cached;
}

export type NotifyEnv = Record<'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_BOT_USERNAME' | 'TELEGRAM_WEBHOOK_SECRET' | 'NEXT_PUBLIC_VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_KEY' | 'VAPID_SUBJECT', string>;

/** M9 Telegram and web push settings (email is not used: deviation 15). Throws naming missing variables only. */
export function notifyEnv(): NotifyEnv {
  const names = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_BOT_USERNAME', 'TELEGRAM_WEBHOOK_SECRET', 'NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const;
  const missing = missingEnvNames(process.env, names);
  if (missing.length > 0) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  return Object.fromEntries(names.map((n) => [n, process.env[n]!.trim()])) as NotifyEnv;
}
