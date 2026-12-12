-- MoMo Access M2: Reset demo also restores the sample Playground events and
-- the seed service requests. Same signature and privileges as M1.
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

  return v_count;
end;
$$;

revoke execute on function public.reset_demo(jsonb) from public, anon, authenticated;
grant execute on function public.reset_demo(jsonb) to service_role;
