// Proves the live-update chain end to end: an event row change fires the
// database trigger, which pings the public `events` channel, which a browser-
// style client (anon key, channels only) receives. Prints no keys or URLs.
import { createClient } from '@supabase/supabase-js';
import { getServiceClient } from '../lib/db/client.ts';
import { serverEnv } from '../lib/env.ts';
import { CHANGED_EVENT, EVENTS_TOPIC } from '../lib/realtime/topics.ts';

const env = serverEnv();
const anon = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let pings = 0;
const channel = anon.channel(EVENTS_TOPIC, { config: { private: false } });
channel.on('broadcast', { event: CHANGED_EVENT }, () => {
  pings += 1;
});

const state = await new Promise<string>((resolve) => {
  const timer = setTimeout(() => resolve('TIMED_OUT'), 10_000);
  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED' && status !== 'CHANNEL_ERROR' && status !== 'TIMED_OUT' && status !== 'CLOSED') return;
    clearTimeout(timer);
    resolve(status);
  });
});

let ok = false;
if (state === 'SUBSCRIBED') {
  const db = getServiceClient();
  const { data, error } = await db
    .from('events')
    .insert({ title: '[e2e] realtime check', starts_at: new Date(Date.now() + 86_400_000).toISOString() })
    .select('id')
    .single();
  if (error) {
    console.log(`realtime FAILED: insert ${error.code}`);
  } else {
    const del = await db.from('events').delete().eq('id', data.id);
    if (del.error) console.log(`realtime WARNING: cleanup ${del.error.code}`);
    const deadline = Date.now() + 10_000;
    while (pings === 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
    ok = pings > 0;
    console.log(ok ? `realtime OK (${pings} pings)` : 'realtime FAILED: no ping within 10 s');
  }
} else {
  console.log(`realtime FAILED: ${state}`);
}

await anon.removeAllChannels();
process.exit(ok ? 0 : 1);
