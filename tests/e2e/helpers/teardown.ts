import { getServiceClient } from '../../../lib/db/client.ts';
import { TEST_EMAIL_DOMAIN } from './db.ts';

/** Playwright globalTeardown: remove only test-created rows (scoped WHERE clauses). */
export default async function teardown(): Promise<void> {
  const db = getServiceClient();
  const res = await db.from('reservations').delete().like('guest_email', `%${TEST_EMAIL_DOMAIN}`);
  if (res.error) throw new Error(`teardown reservations failed: ${res.error.code}`);
  const rl = await db.from('rate_limits').delete().like('key', 'lookup:%');
  if (rl.error) throw new Error(`teardown rate_limits failed: ${rl.error.code}`);
}
