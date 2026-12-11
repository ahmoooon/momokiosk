-- MoMo Access M1: core schema.
-- All access is server-side with the service-role key: RLS is enabled on every
-- table and no policies are defined, so anon/authenticated roles see nothing.

create extension if not exists btree_gist;

create or replace function public.set_updated_at() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Room catalogue ------------------------------------------------------------
create table public.room_types (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  code text not null unique,
  name text not null,
  description text not null,
  capacity int not null check (capacity between 1 and 12),
  demo_rate_myr numeric(10,2) not null check (demo_rate_myr >= 0),
  amenities text[] not null default '{}',
  photo_url text,
  sort_order int not null default 0
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  number text not null unique,
  floor int not null,
  room_type_id uuid not null references public.room_types(id)
);
create index rooms_room_type_id_idx on public.rooms(room_type_id);

-- Stays ---------------------------------------------------------------------
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  booking_id text not null unique,
  qr_token text not null unique,
  room_token text unique,
  guest_name text not null,
  guest_email text not null,
  guests int not null check (guests >= 1),
  room_type_id uuid not null references public.room_types(id),
  room_id uuid not null references public.rooms(id),
  arrival date not null,
  departure date not null,
  status text not null default 'confirmed'
    check (status in ('confirmed', 'checked_in', 'checked_out', 'cancelled')),
  room_total_myr numeric(10,2) not null check (room_total_myr >= 0),
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  cancelled_at timestamptz,
  checkin_session_id uuid,
  is_seed boolean not null default false,
  constraint reservations_dates_check check (departure > arrival),
  -- The database itself refuses double-booking a room.
  constraint reservations_no_overlap exclude using gist (
    room_id with =,
    daterange(arrival, departure, '[)') with &&
  ) where (status <> 'cancelled')
);
create index reservations_room_type_id_idx on public.reservations(room_type_id);
create index reservations_guest_email_idx on public.reservations(lower(guest_email));

create table public.guest_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  kind text not null default 'kiosk' check (kind in ('kiosk')),
  purpose text not null check (purpose in ('checkin', 'checkout')),
  device_id text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_seen_at timestamptz not null default now()
);
create index guest_sessions_reservation_id_idx on public.guest_sessions(reservation_id);

-- In-stay (M2) ----------------------------------------------------------------
create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  category text not null
    check (category in ('towels', 'water', 'toiletries', 'housekeeping', 'maintenance', 'other')),
  quantity int check (quantity is null or quantity >= 1),
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'cancelled'))
);
create index service_requests_reservation_id_idx on public.service_requests(reservation_id);

-- Big Buns (M5) ---------------------------------------------------------------
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  category text not null,
  name text not null,
  description text not null default '',
  price_myr numeric(10,2) not null check (price_myr >= 0),
  dietary text[] not null default '{}',
  available boolean not null default true,
  photo_url text,
  sort_order int not null default 0
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  order_number text not null unique,
  reservation_id uuid references public.reservations(id) on delete cascade,
  payment text not null check (payment in ('pay_now', 'room_charge')),
  fulfilment text not null check (fulfilment in ('room', 'pickup')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'ready_for_pickup', 'completed', 'cancelled')),
  total_myr numeric(10,2) not null check (total_myr >= 0),
  paid_at timestamptz
);
create index orders_reservation_id_idx on public.orders(reservation_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name_snapshot text not null,
  unit_price_myr numeric(10,2) not null check (unit_price_myr >= 0),
  quantity int not null check (quantity >= 1)
);
create index order_items_order_id_idx on public.order_items(order_id);
create index order_items_menu_item_id_idx on public.order_items(menu_item_id);

-- City / events (M3+) -----------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null,
  description text not null default '',
  venue text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity int check (capacity is null or capacity >= 0),
  fee_myr numeric(10,2) check (fee_myr is null or fee_myr >= 0),
  requirements text,
  registration_url text,
  photo_url text
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  notified_at timestamptz,
  unique (reservation_id, event_id)
);
create index reminders_event_id_idx on public.reminders(event_id);

-- Infrastructure -------------------------------------------------------------
create table public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  key text not null unique,
  failures int not null default 0 check (failures >= 0),
  locked_until timestamptz
);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reservation_id uuid references public.reservations(id) on delete set null,
  channel text not null,
  trigger text not null,
  status text not null,
  error text
);
create index notification_log_reservation_id_idx on public.notification_log(reservation_id);

create table public.translations_cache (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  source_table text not null,
  source_id uuid not null,
  field text not null,
  locale text not null,
  text text not null,
  source_hash text not null,
  unique (source_table, source_id, field, locale)
);

-- updated_at triggers + RLS on every table -----------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'room_types', 'rooms', 'reservations', 'guest_sessions', 'service_requests',
    'menu_items', 'orders', 'order_items', 'events', 'reminders', 'rate_limits',
    'notification_log', 'translations_cache'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t
    );
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;
