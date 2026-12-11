import { serverEnv } from '../env.ts';
import { klToday } from '../time.ts';
import { getServiceClient } from './client.ts';
import type { Json } from './database.types.ts';
import { buildSeed, demoGuestsFromEnv } from './seed.ts';

/** Restores the demo seed set (the only sanctioned destructive operation). */
export async function resetDemo(now: Date = new Date()): Promise<number> {
  const env = serverEnv();
  const seed = buildSeed({ today: klToday(now), secret: env.SESSION_SECRET, demoGuests: demoGuestsFromEnv(env) });
  const { data, error } = await getServiceClient().rpc('reset_demo', { p_seed: seed as unknown as Json });
  if (error) throw new Error(`reset_demo failed: ${error.code}`);
  return data;
}
