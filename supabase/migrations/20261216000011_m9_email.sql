-- M9 email updates (Gmail SMTP): one row per checked-in stay, holding the kiosk
-- language used at check-in. Created at check-in, removed at check-out and on
-- demo reset (cascade from reservations). Server-only: RLS on, no policies.
create table public.email_subscriptions (
  reservation_id uuid primary key references public.reservations(id) on delete cascade,
  locale text not null,
  created_at timestamptz not null default now()
);
alter table public.email_subscriptions enable row level security;
