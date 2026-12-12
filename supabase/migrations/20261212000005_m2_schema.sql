-- MoMo Access M2: in-stay schema, realtime "changed" pings and room topics.
-- Pings carry an empty payload: browsers only learn that something changed and
-- re-render through the server, so no guest data travels on public channels.

-- Kiosk sessions for in-stay actions -------------------------------------------
alter table public.guest_sessions drop constraint guest_sessions_purpose_check;
alter table public.guest_sessions
  add constraint guest_sessions_purpose_check check (purpose in ('checkin', 'checkout', 'instay'));

-- Events ---------------------------------------------------------------------
alter table public.events
  add column availability text not null default 'open'
    check (availability in ('open', 'limited', 'full')),
  add column is_sample boolean not null default false;
create index events_starts_at_idx on public.events(starts_at);

-- Service requests: idempotent creation per stay ------------------------------
alter table public.service_requests
  add column client_key uuid,
  add constraint service_requests_client_key_unique unique (reservation_id, client_key);
create index service_requests_status_idx on public.service_requests(status);

-- Topics and pings -------------------------------------------------------------
create or replace function public.room_topic(p_token text) returns text
language sql immutable set search_path = '' as $$
  select 'stay:' || encode(extensions.digest(p_token, 'sha256'), 'hex')
$$;

create or replace function public.notify_stay_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_res uuid;
  v_token text;
begin
  if tg_op = 'DELETE' then v_res := old.reservation_id; else v_res := new.reservation_id; end if;
  begin
    select room_token into v_token from public.reservations where id = v_res;
    if v_token is not null then
      perform realtime.send('{}'::jsonb, 'changed', public.room_topic(v_token), false);
    end if;
    perform realtime.send('{}'::jsonb, 'changed', 'staff', false);
  exception when others then null; -- a ping must never fail the write
  end;
  return null;
end;
$$;

create or replace function public.notify_events_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'events', false);
    perform realtime.send('{}'::jsonb, 'changed', 'staff', false);
  exception when others then null;
  end;
  return null;
end;
$$;

create trigger service_requests_notify after insert or update or delete on public.service_requests
  for each row execute function public.notify_stay_change();
create trigger reminders_notify after insert or update or delete on public.reminders
  for each row execute function public.notify_stay_change();
create trigger events_notify after insert or update or delete on public.events
  for each row execute function public.notify_events_change();

revoke execute on function public.room_topic(text) from public, anon, authenticated;
revoke execute on function public.notify_stay_change() from public, anon, authenticated;
revoke execute on function public.notify_events_change() from public, anon, authenticated;
