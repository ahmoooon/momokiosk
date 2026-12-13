-- MoMo Access M5: Big Buns ordering (spec docs/superpowers/specs/2026-12-13-m5-big-buns-design.md §5.2).
-- Menu fields, order fields, the one-row settings table, place_order, Realtime
-- pings, the published menu, and reset_demo restoring menu and settings.

-- Columns ----------------------------------------------------------------------
alter table public.menu_items
  add column code text unique,
  add column counter_only boolean not null default false,
  add column photo_credit text;
create index menu_items_category_idx on public.menu_items(category, sort_order);

alter table public.orders
  add column pickup_number int,
  add column device_id uuid,
  add column idempotency_key uuid unique;
create index orders_created_at_idx on public.orders(created_at);

-- Settings (one row) -----------------------------------------------------------
create table public.big_buns_settings (
  id int primary key check (id = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  opens_at time not null,
  closes_at time not null check (closes_at > opens_at),
  promo text not null default '' check (char_length(promo) <= 200),
  pickup_day date,
  pickup_seq int not null default 0
);
alter table public.big_buns_settings enable row level security;
create trigger big_buns_settings_set_updated_at before update on public.big_buns_settings
  for each row execute function public.set_updated_at();
grant select, insert, update, delete on public.big_buns_settings to service_role;
revoke all on public.big_buns_settings from anon, authenticated;

insert into public.big_buns_settings (id, opens_at, closes_at, promo)
values (1, '12:00', '22:30', 'Enjoy complimentary fries and a drink with every burger, toastie or hotdog order at lunch.');

-- Realtime pings (empty payloads, as M2) ---------------------------------------
create or replace function public.notify_menu_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'menu', false);
    perform realtime.send('{}'::jsonb, 'changed', 'staff', false);
  exception when others then null; -- a ping must never fail the write
  end;
  return null;
end;
$$;
revoke execute on function public.notify_menu_change() from public, anon, authenticated;

create trigger orders_notify after insert or update or delete on public.orders
  for each row execute function public.notify_stay_change();
create trigger menu_items_notify after insert or update or delete on public.menu_items
  for each statement execute function public.notify_menu_change();
create trigger big_buns_settings_notify after update on public.big_buns_settings
  for each row when (old.opens_at is distinct from new.opens_at
                     or old.closes_at is distinct from new.closes_at
                     or old.promo is distinct from new.promo)
  execute function public.notify_menu_change();

-- place_order ------------------------------------------------------------------
-- Validates and writes one order atomically. Prices come from menu_items, never
-- from the caller. The settings row lock serialises orders, so pickup numbers
-- are unique and a repeated idempotency key finds the first order.
create or replace function public.place_order(
  p_items jsonb,
  p_payment text,
  p_fulfilment text,
  p_reservation_id uuid,
  p_device_id uuid,
  p_idempotency_key uuid,
  p_now timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lines jsonb;
  v_settings big_buns_settings%rowtype;
  v_existing orders%rowtype;
  v_kl timestamp := p_now at time zone 'Asia/Kuala_Lumpur';
  v_bad uuid[];
  v_status text;
  v_pickup int;
  v_total numeric(10,2);
  v_order_id uuid;
  v_order_number text;
begin
  if p_payment is null or p_payment not in ('pay_now', 'room_charge')
     or p_fulfilment is null or p_fulfilment not in ('room', 'pickup')
     or p_idempotency_key is null or p_now is null
     or ((p_payment = 'room_charge' or p_fulfilment = 'room') and p_reservation_id is null)
     or p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 20 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  -- Merge duplicate lines; any malformed line makes the whole order invalid.
  begin
    if exists (select 1 from jsonb_array_elements(p_items) x
               where jsonb_typeof(x) <> 'object' or (x ->> 'quantity')::int < 1) then
      return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    select jsonb_agg(jsonb_build_object('item_id', item_id, 'quantity', quantity))
      into v_lines
    from (
      select (x ->> 'item_id')::uuid as item_id, sum((x ->> 'quantity')::int) as quantity
      from jsonb_array_elements(p_items) as x
      group by 1
    ) m;
  exception when invalid_text_representation or numeric_value_out_of_range then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end;
  if exists (
       select 1 from jsonb_array_elements(v_lines) l
       where (l ->> 'item_id') is null or (l ->> 'quantity') is null
          or (l ->> 'quantity')::int not between 1 and 10)
     or (select sum((l ->> 'quantity')::int) from jsonb_array_elements(v_lines) l) > 20 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  select * into v_settings from big_buns_settings where id = 1 for update;
  if not found then
    raise exception 'place_order: big_buns_settings row missing';
  end if;

  select * into v_existing from orders where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('ok', true, 'order_id', v_existing.id, 'order_number', v_existing.order_number,
                              'pickup_number', v_existing.pickup_number, 'total_myr', v_existing.total_myr);
  end if;

  if v_kl::time < v_settings.opens_at or v_kl::time >= v_settings.closes_at then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  select array_agg((l ->> 'item_id')::uuid) into v_bad
  from jsonb_array_elements(v_lines) l
  left join menu_items mi on mi.id = (l ->> 'item_id')::uuid
  where mi.id is null or not mi.available;
  if v_bad is not null then
    return jsonb_build_object('ok', false, 'error', 'unavailable', 'unavailable_ids', to_jsonb(v_bad));
  end if;

  if exists (select 1 from jsonb_array_elements(v_lines) l
             join menu_items mi on mi.id = (l ->> 'item_id')::uuid where mi.counter_only) then
    return jsonb_build_object('ok', false, 'error', 'counter_only');
  end if;

  if p_reservation_id is not null then
    select status into v_status from reservations where id = p_reservation_id for update;
    if v_status is distinct from 'checked_in' then
      return jsonb_build_object('ok', false, 'error', 'not_checked_in');
    end if;
  end if;

  if p_fulfilment = 'pickup' then
    if v_settings.pickup_day is distinct from v_kl::date then
      v_settings.pickup_seq := 0;
    end if;
    v_pickup := v_settings.pickup_seq + 1;
    update big_buns_settings set pickup_day = v_kl::date, pickup_seq = v_pickup where id = 1;
  end if;

  select round(sum(mi.price_myr * (l ->> 'quantity')::int), 2) into v_total
  from jsonb_array_elements(v_lines) l join menu_items mi on mi.id = (l ->> 'item_id')::uuid;

  v_order_number := 'MOMO-ORD-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
  insert into orders (order_number, reservation_id, payment, fulfilment, status, total_myr, paid_at,
                      pickup_number, device_id, idempotency_key)
  values (v_order_number, p_reservation_id, p_payment, p_fulfilment, 'pending', v_total,
          case when p_payment = 'pay_now' then p_now end, v_pickup, p_device_id, p_idempotency_key)
  returning id into v_order_id;

  insert into order_items (order_id, menu_item_id, name_snapshot, unit_price_myr, quantity)
  select v_order_id, mi.id, mi.name, mi.price_myr, (l ->> 'quantity')::int
  from jsonb_array_elements(v_lines) l join menu_items mi on mi.id = (l ->> 'item_id')::uuid
  order by mi.category, mi.sort_order;

  return jsonb_build_object('ok', true, 'order_id', v_order_id, 'order_number', v_order_number,
                            'pickup_number', v_pickup, 'total_myr', v_total);
end;
$$;
revoke execute on function public.place_order(jsonb, text, text, uuid, uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, text, text, uuid, uuid, uuid, timestamptz) to service_role;

-- The published menu (March 2026), generated from lib/db/menu-seed.ts --------
insert into public.menu_items (code, category, name, description, price_myr, dietary, counter_only, photo_url, photo_credit, sort_order) values
  ('classic-beef', 'burgers', 'Classic Beef', 'grilled beef · american cheese · lettuce · caramelised onions · gherkins', 25.00, '{}', false, '/menu/classic-beef.jpg', 'Photo: MoMo''s menu', 1),
  ('taiwanese-chicken', 'burgers', 'Taiwanese Chicken', 'fried chicken · smoked paprika aioli · slaw · thai basil', 22.00, '{}', false, '/menu/taiwanese-chicken.jpg', 'Photo: MoMo''s menu', 2),
  ('beef-bacon', 'burgers', 'Beef Bacon', 'grilled beef · beef bacon · american cheese · potato rosti · chili jam', 28.00, '{}', false, '/menu/beef-bacon.jpg', 'Photo: MoMo''s menu', 3),
  ('chicken-satay', 'burgers', 'Chicken Satay', 'grilled chicken · peanut sauce · grated carrot · cucumber · pickled shallots', 22.00, '{}', false, '/menu/chicken-satay.jpg', 'Photo: MoMo''s menu', 4),
  ('kimchi', 'toasties', 'Kimchi', 'kimchi · mozzarella · cheddar · american cheese', 22.00, '{vegetarian}', false, '/menu/kimchi.jpg', 'Photo: MoMo''s menu', 1),
  ('beef-rendang', 'toasties', 'Beef Rendang', 'pulled beef rendang · red sambal aioli · mozzarella · cheddar · american cheese', 28.00, '{}', false, '/menu/beef-rendang.jpg', 'Photo: MoMo''s menu', 2),
  ('egg-mayo', 'toasties', 'Egg Mayo', 'egg mayo · mozzarella · cheddar · american cheese', 22.00, '{vegetarian}', false, '/menu/egg-mayo-garlic-mushroom.jpg', 'Photo: MoMo''s menu', 3),
  ('garlic-mushroom', 'toasties', 'Garlic Mushroom', 'sauteed mushrooms · green sambal aioli · mozzarella · cheddar · american cheese', 22.00, '{vegetarian}', false, '/menu/egg-mayo-garlic-mushroom.jpg', 'Photo: MoMo''s menu', 4),
  ('spicy-relish', 'hotdogs', 'Spicy Relish', 'butter-toasted bun · dijon mayonnaise · chicken hotdog · melted cheese · spicy relish', 15.00, '{}', false, '/menu/spicy-relish.jpg', 'Photo: MoMo''s menu', 1),
  ('garlic-cereal', 'hotdogs', 'Garlic Cereal', 'butter-toasted bun · dijon mayonnaise · chicken hotdog · melted cheese · crispy garlic breadcrumbs', 15.00, '{}', false, '/menu/garlic-cereal.jpg', 'Photo: MoMo''s menu', 2),
  ('beef-bolognese', 'pasta', 'Beef Bolognese', 'beef bolognese · pasta · parmesan cheese · garlic bread', 22.00, '{}', false, '/menu/beef-bolognese.jpg', 'Photo: MoMo''s menu', 1),
  ('chicken-alfredo', 'pasta', 'Chicken Alfredo', 'grill chicken · carbonara · pasta · parsley · garlic bread', 22.00, '{}', false, '/menu/chicken-alfredo.jpg', 'Photo: MoMo''s menu', 2),
  ('smoked-duck-aglio-olio', 'pasta', 'Smoked Duck Aglio Olio', 'smoked duck · pasta · sundried tomato · parsley · garlic bread', 24.00, '{}', false, '/menu/smoked-duck-aglio-olio.jpg', 'Photo: MoMo''s menu', 3),
  ('aglio-olio', 'pasta', 'Aglio Olio', 'pasta · sundried tomato · parsley · garlic bread', 18.00, '{vegetarian}', false, '/menu/aglio-olio.jpg', 'Photo: MoMo''s menu', 4),
  ('taiwanese-popcorn-chicken', 'sides', 'Taiwanese Popcorn Chicken', '', 18.00, '{}', false, null, null, 1),
  ('mozzarella-sticks', 'sides', 'Mozzarella Sticks', '', 18.00, '{vegetarian}', false, null, null, 2),
  ('onion-rings', 'sides', 'Onion Rings', '', 15.00, '{vegetarian}', false, null, null, 3),
  ('chicken-wings', 'sides', 'Chicken Wings', '', 18.00, '{}', false, null, null, 4),
  ('spiced-fries', 'sides', 'Spiced Fries', '', 12.00, '{vegetarian}', false, null, null, 5),
  ('fries', 'sides', 'Fries', '', 10.00, '{vegetarian}', false, null, null, 6),
  ('sweet-cream', 'milkshakes', 'Sweet Cream', 'vanilla ice cream · corn · salted peanut brittle · fresh yarra milk', 18.00, '{}', false, '/menu/milkshakes.jpg', 'Photo: MoMo''s menu', 1),
  ('chunky-monkey', 'milkshakes', 'Chunky Monkey', 'chocolate ice cream · vanilla ice cream · banana · peanut butter · brownies bits · peanut crumble · fresh yarra milk', 18.00, '{}', false, '/menu/milkshakes.jpg', 'Photo: MoMo''s menu', 2),
  ('sunshine-shake', 'milkshakes', 'Sunshine Shake', 'mango · coconut ice cream · palm sugar syrup · coconut crumble · pineapple · fresh yarra milk', 18.00, '{}', false, '/menu/milkshakes.jpg', 'Photo: MoMo''s menu', 3),
  ('espresso', 'coffee', 'Espresso', '', 8.00, '{}', false, null, null, 1),
  ('double-espresso', 'coffee', 'Double Espresso', '', 10.00, '{}', false, null, null, 2),
  ('long-black', 'coffee', 'Long Black', '', 12.00, '{}', false, null, null, 3),
  ('cappuccino', 'coffee', 'Cappuccino', '', 12.00, '{}', false, null, null, 4),
  ('latte', 'coffee', 'Latte', '', 12.00, '{}', false, null, null, 5),
  ('flat-white', 'coffee', 'Flat White', '', 12.00, '{}', false, null, null, 6),
  ('hot-chocolate', 'coffee', 'Hot Chocolate', '', 12.00, '{}', false, null, null, 7),
  ('mocha', 'coffee', 'Mocha', '', 14.00, '{}', false, null, null, 8),
  ('english-breakfast', 'coffee', 'English Breakfast', '', 10.00, '{}', false, null, null, 9),
  ('green-tea', 'coffee', 'Green Tea', '', 10.00, '{}', false, null, null, 10),
  ('chamomile', 'coffee', 'Chamomile', '', 10.00, '{}', false, null, null, 11),
  ('cola', 'soft_drinks', 'Cola', '', 8.00, '{}', false, null, null, 1),
  ('sprite', 'soft_drinks', 'Sprite', '', 8.00, '{}', false, null, null, 2),
  ('tonic-water', 'soft_drinks', 'Tonic Water', '', 8.00, '{}', false, null, null, 3),
  ('ginger-ale', 'soft_drinks', 'Ginger Ale', '', 8.00, '{}', false, null, null, 4),
  ('soda-water', 'soft_drinks', 'Soda Water', '', 8.00, '{}', false, null, null, 5),
  ('orange-juice', 'juices', 'Orange Juice', '', 15.00, '{}', false, null, null, 1),
  ('apple-juice', 'juices', 'Apple Juice', '', 15.00, '{}', false, null, null, 2),
  ('earl-grey-berry-iced-tea', 'mocktails', 'Earl Grey Berry Iced Tea', '', 15.00, '{}', false, null, null, 1),
  ('virgin-mojito', 'mocktails', 'Virgin Mojito', '', 15.00, '{}', false, null, null, 2),
  ('tiger', 'beer', 'Tiger', '', 24.00, '{}', true, null, null, 1),
  ('heineken', 'beer', 'Heineken', '', 26.00, '{}', true, null, null, 2),
  ('guinness', 'beer', 'Guinness', '', 26.00, '{}', true, null, null, 3),
  ('corona', 'beer', 'Corona', '', 28.00, '{}', true, null, null, 4),
  ('kirin-ichiban', 'beer', 'Kirin Ichiban', '', 29.00, '{}', true, null, null, 5),
  ('apple-fox', 'beer', 'Apple Fox', '', 25.00, '{}', true, null, null, 6),
  ('pisco-sour', 'cocktails', 'Pisco Sour', 'pisco · lemon juice · sugar syrup · egg', 35.00, '{}', true, null, null, 1),
  ('caipirinha', 'cocktails', 'Caipirinha', 'cachaca · homemade apple soda · brown sugar', 35.00, '{}', true, null, null, 2),
  ('margarita', 'cocktails', 'Margarita', 'tequila · cointreau · sugar syrup · lemon juice', 35.00, '{}', true, null, null, 3),
  ('mojito', 'cocktails', 'Mojito', 'rum · mint leave · lime juice · sugar syrup · soda water', 35.00, '{}', true, null, null, 4),
  ('momo-island', 'xl_cocktails', 'MoMo Island (1 litre)', 'tequila · gin · rum · cointreau · vodka · coca-cola', 95.00, '{}', true, null, null, 1),
  ('red-sangria', 'xl_cocktails', 'Red Sangria (1 litre)', 'red wine · rum · passion fruit · sugar syrup · orange juice', 85.00, '{}', true, null, null, 2),
  ('white-sangria', 'xl_cocktails', 'White Sangria (1 litre)', 'white wine · rum · elderflower syrup · lemongrass syrup · orange juice · lemon juice', 85.00, '{}', true, null, null, 3),
  ('el-molino-sauvignon-blanc-glass', 'wine', 'El Molino Sauvignon Blanc (glass)', '', 25.00, '{}', true, null, null, 1),
  ('el-molino-sauvignon-blanc-bottle', 'wine', 'El Molino Sauvignon Blanc (bottle)', '', 120.00, '{}', true, null, null, 2),
  ('el-molino-merlot-glass', 'wine', 'El Molino Merlot (glass)', '', 25.00, '{}', true, null, null, 3),
  ('el-molino-merlot-bottle', 'wine', 'El Molino Merlot (bottle)', '', 120.00, '{}', true, null, null, 4),
  ('absolut-blue-vodka-glass', 'liquor', 'Absolut Blue Vodka (glass)', '', 20.00, '{}', true, null, null, 1),
  ('absolut-blue-vodka-bottle', 'liquor', 'Absolut Blue Vodka (bottle)', '', 300.00, '{}', true, null, null, 2),
  ('gordons-gin-glass', 'liquor', 'Gordon''s Gin (glass)', '', 20.00, '{}', true, null, null, 3),
  ('gordons-gin-bottle', 'liquor', 'Gordon''s Gin (bottle)', '', 300.00, '{}', true, null, null, 4),
  ('famous-grouse-whiskey-glass', 'liquor', 'Famous Grouse Whiskey (glass)', '', 20.00, '{}', true, null, null, 5),
  ('famous-grouse-whiskey-bottle', 'liquor', 'Famous Grouse Whiskey (bottle)', '', 300.00, '{}', true, null, null, 6),
  ('bacardi-rum-glass', 'liquor', 'Bacardi Rum (glass)', '', 20.00, '{}', true, null, null, 7),
  ('bacardi-rum-bottle', 'liquor', 'Bacardi Rum (bottle)', '', 300.00, '{}', true, null, null, 8),
  ('sierra-reposado-tequila-glass', 'liquor', 'Sierra Reposado Tequila (glass)', '', 20.00, '{}', true, null, null, 9),
  ('sierra-reposado-tequila-bottle', 'liquor', 'Sierra Reposado Tequila (bottle)', '', 300.00, '{}', true, null, null, 10)
on conflict (code) do nothing;

-- reset_demo (M2 body) also restores the Big Buns menu and settings, and removes walk-in orders.
create or replace function public.reset_demo(p_seed jsonb) returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expected int;
  v_count int;
  v_order jsonb;
  v_order_id uuid;
  v_requests_expected int;
  v_requests int;
begin
  -- Cascades to guest_sessions, service_requests, orders (+ items), reminders.
  delete from reservations where true;
  delete from orders where reservation_id is null; -- M5: walk-in orders
  delete from rate_limits where true;
  delete from notification_log where true;

  insert into room_types (code, name, description, capacity, demo_rate_myr, amenities, sort_order)
  select x.code, x.name, x.description, x.capacity, x.demo_rate_myr, x.amenities, x.sort_order
  from jsonb_to_recordset(p_seed -> 'room_types') as x(
    code text, name text, description text, capacity int,
    demo_rate_myr numeric, amenities text[], sort_order int
  )
  on conflict (code) do update set
    name = excluded.name,
    description = excluded.description,
    capacity = excluded.capacity,
    demo_rate_myr = excluded.demo_rate_myr,
    amenities = excluded.amenities,
    sort_order = excluded.sort_order;

  insert into rooms (number, floor, room_type_id)
  select x.number, x.floor, rt.id
  from jsonb_to_recordset(p_seed -> 'rooms') as x(number text, floor int, room_type_code text)
  join room_types rt on rt.code = x.room_type_code
  on conflict (number) do update set
    floor = excluded.floor,
    room_type_id = excluded.room_type_id;

  v_expected := jsonb_array_length(p_seed -> 'reservations');
  insert into reservations (
    booking_id, qr_token, room_token, guest_name, guest_email, guests,
    room_type_id, room_id, arrival, departure, status, room_total_myr,
    checked_in_at, checked_out_at, cancelled_at, is_seed
  )
  select
    x.booking_id, x.qr_token, x.room_token, x.guest_name, x.guest_email, x.guests,
    rt.id, r.id, x.arrival, x.departure, x.status, x.room_total_myr,
    x.checked_in_at, x.checked_out_at, x.cancelled_at, true
  from jsonb_to_recordset(p_seed -> 'reservations') as x(
    booking_id text, qr_token text, room_token text, guest_name text, guest_email text,
    guests int, room_type_code text, room_number text, arrival date, departure date,
    status text, room_total_myr numeric, checked_in_at timestamptz,
    checked_out_at timestamptz, cancelled_at timestamptz
  )
  join room_types rt on rt.code = x.room_type_code
  join rooms r on r.number = x.room_number;
  get diagnostics v_count = row_count;
  if v_count <> v_expected then
    raise exception 'reset_demo: % of % seed reservations reference an unknown room or room type',
      v_expected - v_count, v_expected;
  end if;

  for v_order in select value from jsonb_array_elements(coalesce(p_seed -> 'orders', '[]'::jsonb))
  loop
    v_order_id := null;
    insert into orders (order_number, reservation_id, payment, fulfilment, status, total_myr)
    select v_order ->> 'order_number', res.id, v_order ->> 'payment', v_order ->> 'fulfilment',
           v_order ->> 'status', (v_order ->> 'total_myr')::numeric
    from reservations res
    where res.booking_id = v_order ->> 'booking_id'
    returning id into v_order_id;
    if v_order_id is null then
      raise exception 'reset_demo: order % references an unknown booking', v_order ->> 'order_number';
    end if;

    insert into order_items (order_id, name_snapshot, unit_price_myr, quantity)
    select v_order_id, i.name_snapshot, i.unit_price_myr, i.quantity
    from jsonb_to_recordset(coalesce(v_order -> 'items', '[]'::jsonb)) as i(
      name_snapshot text, unit_price_myr numeric, quantity int
    );
  end loop;

  -- M2: sample Playground events (staff-created events, is_sample = false, survive a reset).
  delete from events where is_sample;
  insert into events (title, description, venue, starts_at, ends_at, fee_myr, requirements, registration_url, availability, is_sample)
  select x.title, x.description, x.venue, x.starts_at, x.ends_at, x.fee_myr, x.requirements, x.registration_url, x.availability, true
  from jsonb_to_recordset(coalesce(p_seed -> 'events', '[]'::jsonb)) as x(
    title text, description text, venue text, starts_at timestamptz, ends_at timestamptz,
    fee_myr numeric, requirements text, registration_url text, availability text
  );

  -- M2: seed service requests (the old ones went with their reservations).
  v_requests_expected := jsonb_array_length(coalesce(p_seed -> 'service_requests', '[]'::jsonb));
  insert into service_requests (reservation_id, category, quantity, notes, status)
  select res.id, x.category, x.quantity, x.notes, x.status
  from jsonb_to_recordset(coalesce(p_seed -> 'service_requests', '[]'::jsonb)) as x(
    booking_id text, category text, quantity int, notes text, status text
  )
  join reservations res on res.booking_id = x.booking_id;
  get diagnostics v_requests = row_count;
  if v_requests <> v_requests_expected then
    raise exception 'reset_demo: % of % seed requests reference an unknown booking', v_requests_expected - v_requests, v_requests_expected;
  end if;

  -- M5: the published Big Buns menu (staff-added or edited items go back to the seed) and settings.
  if p_seed ? 'menu_items' then
    insert into menu_items (code, category, name, description, price_myr, dietary, available, counter_only, photo_url, photo_credit, sort_order)
    select x.code, x.category, x.name, x.description, x.price_myr, x.dietary, true, x.counter_only, x.photo_url, x.photo_credit, x.sort_order
    from jsonb_to_recordset(p_seed -> 'menu_items') as x(
      code text, category text, name text, description text, price_myr numeric, dietary text[],
      counter_only boolean, photo_url text, photo_credit text, sort_order int
    )
    on conflict (code) do update set
      category = excluded.category,
      name = excluded.name,
      description = excluded.description,
      price_myr = excluded.price_myr,
      dietary = excluded.dietary,
      available = true,
      counter_only = excluded.counter_only,
      photo_url = excluded.photo_url,
      photo_credit = excluded.photo_credit,
      sort_order = excluded.sort_order;
    delete from menu_items
    where code is null or code not in (select x ->> 'code' from jsonb_array_elements(p_seed -> 'menu_items') x);
  end if;
  if p_seed ? 'big_buns_settings' then
    update big_buns_settings set
      opens_at = (p_seed -> 'big_buns_settings' ->> 'opens_at')::time,
      closes_at = (p_seed -> 'big_buns_settings' ->> 'closes_at')::time,
      promo = p_seed -> 'big_buns_settings' ->> 'promo',
      pickup_day = null,
      pickup_seq = 0
    where id = 1;
  end if;

  return v_count;
end;
$$;

revoke execute on function public.reset_demo(jsonb) from public, anon, authenticated;
grant execute on function public.reset_demo(jsonb) to service_role;
