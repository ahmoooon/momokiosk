-- MoMo Access M1: atomic multi-step writes, callable only by service_role.

-- Security advisor (extension_in_public): keep btree_gist out of the exposed
-- public schema. The exclusion constraint binds its operator class by OID, so
-- relocating the extension does not affect it.
create schema if not exists extensions;
alter extension btree_gist set schema extensions;

-- create_booking ---------------------------------------------------------------
-- Assigns the first free room of the type (by room number). The exclusion
-- constraint closes the race between two guests booking the last room: a
-- conflicting insert raises exclusion_violation and the loop tries the next room.
-- Unique violations on booking_id / qr_token are deliberately NOT caught (23505),
-- so the caller can retry with fresh identifiers.
create or replace function public.create_booking(
  p_room_type_id uuid,
  p_arrival date,
  p_departure date,
  p_guests int,
  p_guest_name text,
  p_guest_email text,
  p_booking_id text,
  p_qr_token text,
  p_room_total numeric
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity int;
  v_room record;
  v_id uuid;
begin
  select capacity into v_capacity from room_types where id = p_room_type_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_availability');
  end if;
  if p_guests is null or p_guests < 1 or p_guests > v_capacity then
    return jsonb_build_object('ok', false, 'error', 'invalid_guests');
  end if;

  for v_room in
    select id, number from rooms where room_type_id = p_room_type_id order by number
  loop
    begin
      insert into reservations (
        booking_id, qr_token, guest_name, guest_email, guests,
        room_type_id, room_id, arrival, departure, status, room_total_myr
      ) values (
        p_booking_id, p_qr_token, p_guest_name, p_guest_email, p_guests,
        p_room_type_id, v_room.id, p_arrival, p_departure, 'confirmed', p_room_total
      )
      returning id into v_id;
      return jsonb_build_object('ok', true, 'reservation_id', v_id, 'room_number', v_room.number);
    exception when exclusion_violation then
      null; -- room taken for these dates: try the next one
    end;
  end loop;

  return jsonb_build_object('ok', false, 'error', 'no_availability');
end;
$$;

-- checkout_reservation ---------------------------------------------------------
-- One transaction: require checked_in, settle unpaid room charges (only if the
-- fake payment succeeded), mark checked_out and revoke the kiosk session.
create or replace function public.checkout_reservation(
  p_reservation_id uuid,
  p_session_id uuid,
  p_paid boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_balance numeric;
begin
  select status into v_status from reservations where id = p_reservation_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_status = 'checked_out' then
    return jsonb_build_object('ok', false, 'error', 'already_checked_out');
  elsif v_status = 'confirmed' then
    return jsonb_build_object('ok', false, 'error', 'not_checked_in');
  elsif v_status = 'cancelled' then
    return jsonb_build_object('ok', false, 'error', 'cancelled');
  end if;

  select coalesce(sum(total_myr), 0) into v_balance
  from orders
  where reservation_id = p_reservation_id
    and payment = 'room_charge'
    and paid_at is null
    and status <> 'cancelled';

  if v_balance > 0 and not coalesce(p_paid, false) then
    return jsonb_build_object('ok', false, 'error', 'payment_required');
  end if;

  update orders set paid_at = now()
  where reservation_id = p_reservation_id
    and payment = 'room_charge'
    and paid_at is null
    and status <> 'cancelled';

  update reservations
  set status = 'checked_out', checked_out_at = now()
  where id = p_reservation_id;

  update guest_sessions
  set revoked_at = now()
  where id = p_session_id and reservation_id = p_reservation_id and revoked_at is null;

  return jsonb_build_object('ok', true);
end;
$$;

-- reset_demo -------------------------------------------------------------------
-- The only sanctioned destructive operation: restores the seed set built by
-- lib/db/seed.ts (the Seed type serialised as-is). Runs in one transaction.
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

  return v_count;
end;
$$;

-- Privileges: server-side service role only.
revoke execute on function public.create_booking(uuid, date, date, int, text, text, text, text, numeric)
  from public, anon, authenticated;
revoke execute on function public.checkout_reservation(uuid, uuid, boolean)
  from public, anon, authenticated;
revoke execute on function public.reset_demo(jsonb)
  from public, anon, authenticated;
grant execute on function public.create_booking(uuid, date, date, int, text, text, text, text, numeric)
  to service_role;
grant execute on function public.checkout_reservation(uuid, uuid, boolean) to service_role;
grant execute on function public.reset_demo(jsonb) to service_role;
