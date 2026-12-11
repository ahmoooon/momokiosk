-- Atomic manual-lookup lockout (fixes a read-then-write race: parallel wrong
-- lookups all read failures = 0 and none reached the lock).
--
-- Called BEFORE a manual lookup. Each attempt is counted up front, under a row
-- lock, so concurrent requests are serialised per key. Rule (mirrors
-- lib/db/rate-limit-rules.ts afterFailure): a locked key refuses without
-- counting; an expired lock starts the count again; reaching p_max failures
-- locks the key for p_lock_seconds. A successful lookup deletes the keys.
--
-- Returns the seconds the caller must wait (0 = go ahead with the lookup).
create or replace function public.register_lookup_attempt(p_keys text[], p_max int, p_lock_seconds int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_wait int;
begin
  if p_keys is null or cardinality(p_keys) = 0 then
    return 0;
  end if;

  insert into rate_limits (key) select distinct unnest(p_keys) on conflict (key) do nothing;
  -- Lock in a stable order so two requests sharing keys cannot deadlock.
  perform 1 from rate_limits where key = any (p_keys) order by key for update;

  select coalesce(ceil(max(extract(epoch from (locked_until - v_now))))::int, 0)
    into v_wait
    from rate_limits
   where key = any (p_keys) and locked_until > v_now;
  if v_wait > 0 then
    return v_wait;
  end if;

  update rate_limits r
     set failures = case when n.next_failures >= p_max then 0 else n.next_failures end,
         locked_until = case when n.next_failures >= p_max then v_now + make_interval(secs => p_lock_seconds) else null end
    from (
      select key, (case when locked_until is not null then 0 else failures end) + 1 as next_failures
        from rate_limits
       where key = any (p_keys)
    ) n
   where r.key = n.key;

  return 0;
end;
$$;

revoke all on function public.register_lookup_attempt(text[], int, int) from public, anon, authenticated;
grant execute on function public.register_lookup_attempt(text[], int, int) to service_role;
