-- Per-key request cap in a fixed time window (M3 maps calls).
--
-- register_lookup_attempt only resets its count when the lock expires, so used
-- as a plain cap it locked a kiosk after N calls in total, not N per minute.
-- This function reuses the rate_limits table with a different reading of its
-- columns: `failures` = hits in the current window, `locked_until` = when the
-- window ends. Keys are namespaced by the caller (e.g. `maps:device:<uuid>`),
-- so they never meet the lookup keys.
--
-- Returns the seconds the caller must wait (0 = go ahead; the hit is counted).
create or replace function public.register_rate_hit(p_key text, p_max int, p_window_seconds int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row rate_limits%rowtype;
begin
  insert into rate_limits (key, failures, locked_until)
  values (p_key, 0, v_now)
  on conflict (key) do nothing;

  select * into v_row from rate_limits where key = p_key for update;

  if v_row.locked_until is null or v_row.locked_until <= v_now then
    update rate_limits
       set failures = 1, locked_until = v_now + make_interval(secs => p_window_seconds), updated_at = v_now
     where key = p_key;
    return 0;
  end if;

  if v_row.failures >= p_max then
    return greatest(1, ceil(extract(epoch from (v_row.locked_until - v_now)))::int);
  end if;

  update rate_limits set failures = v_row.failures + 1, updated_at = v_now where key = p_key;
  return 0;
end;
$$;

revoke all on function public.register_rate_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.register_rate_hit(text, int, int) to service_role;
