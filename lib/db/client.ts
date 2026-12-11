import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { serverEnv } from '../env.ts';
import type { Database } from './database.types.ts';

// Server-only: uses the service-role key. Never import from a client component;
// `npm run check-bundle` fails the deploy if the key reaches .next/static.
let client: SupabaseClient<Database> | null = null;

export function getServiceClient(): SupabaseClient<Database> {
  if (client) return client;
  const env = serverEnv();
  client = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
