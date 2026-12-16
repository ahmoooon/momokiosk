-- M9 notifications: Telegram links, web push subscriptions, and the per-minute
-- reminder job. New tables only; all server-only (RLS on, no policies).
-- Rows go with their reservation (reset deletes reservations; check-out deletes
-- links and subscriptions in the app).

create table public.telegram_link_tokens (
  token_hash text primary key,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index telegram_link_tokens_reservation_idx on public.telegram_link_tokens(reservation_id);
alter table public.telegram_link_tokens enable row level security;

create table public.telegram_links (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  chat_id bigint not null,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  unique (reservation_id, chat_id)
);
create index telegram_links_chat_idx on public.telegram_links(chat_id);
alter table public.telegram_links enable row level security;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  locale text not null default 'en',
  created_at timestamptz not null default now()
);
create index push_subscriptions_reservation_idx on public.push_subscriptions(reservation_id);
alter table public.push_subscriptions enable row level security;

-- The reminder job's key lives only here, so nobody copies a secret into the database.
create table public.cron_keys (
  name text primary key,
  key text not null
);
alter table public.cron_keys enable row level security;
insert into public.cron_keys (name, key)
values ('reminders', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''));

create index notification_log_trigger_idx on public.notification_log(reservation_id, trigger);

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Every minute: ask the app to send reminders for events starting within the hour.
-- The database is shared with tests, so the job always calls production.
select cron.schedule(
  'momo-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://momoaikiosk.vercel.app/api/cron/reminders',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', (select key from public.cron_keys where name = 'reminders')),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);
