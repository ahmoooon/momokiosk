import { getServiceClient } from '../../../lib/db/client.ts';
import { deleteTestOrders, TEST_EMAIL_DOMAIN } from './db.ts';

/** Playwright globalTeardown: remove only test-created rows (scoped WHERE clauses; test events are titled `[e2e] …`, test malls have `e2e-` place IDs). */
export default async function teardown(): Promise<void> {
  const db = getServiceClient();
  const res = await db.from('reservations').delete().like('guest_email', `%${TEST_EMAIL_DOMAIN}`);
  if (res.error) throw new Error(`teardown reservations failed: ${res.error.code}`);
  const rl = await db.from('rate_limits').delete().like('key', 'lookup:%');
  if (rl.error) throw new Error(`teardown rate_limits failed: ${rl.error.code}`);
  const ev = await db.from('events').delete().like('title', '[e2e]%');
  if (ev.error) throw new Error(`teardown events failed: ${ev.error.code}`);
  await deleteTestOrders();
  await deleteTestMenuItems();
  const tc = await db.from('translations_cache').delete().like('locale', 'fake:%');
  if (tc.error) throw new Error(`teardown translations failed: ${tc.error.code}`);
  const malls = await db.from('mall_directories').delete().like('place_id', 'e2e-%');
  if (malls.error) throw new Error(`teardown mall directories failed: ${malls.error.code}`);
  // Only the test server (NOTIFY_FAKE=1) writes status "fake".
  const nl = await db.from('notification_log').delete().eq('status', 'fake');
  if (nl.error) throw new Error(`teardown notification log failed: ${nl.error.code}`);
}

/** Menu items staff tests add are named `[e2e] …`. */
async function deleteTestMenuItems(): Promise<void> {
  const { error } = await getServiceClient().from('menu_items').delete().like('name', '[e2e]%');
  if (error) throw new Error(`teardown menu items failed: ${error.code}`);
}
