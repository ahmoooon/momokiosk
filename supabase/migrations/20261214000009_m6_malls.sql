-- M6 Malls: dated snapshots of official mall store directories (spec §5.7).
-- Only what the malls' own websites publish is stored (names, lots, categories,
-- links); no Google content. New tables only; server-side (service role) only.

create table public.mall_directories (
  id uuid primary key default gen_random_uuid(),
  place_id text not null unique,
  name text not null,
  source_url text not null,
  imported_at timestamptz,
  store_count int not null default 0,
  last_error text,
  last_error_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mall_directory_stores (
  id uuid primary key default gen_random_uuid(),
  directory_id uuid not null references public.mall_directories (id) on delete cascade,
  name text not null,
  name_key text not null,
  lot text,
  category text,
  detail_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index mall_directory_stores_directory_idx on public.mall_directory_stores (directory_id);

alter table public.mall_directories enable row level security;
alter table public.mall_directory_stores enable row level security;
revoke all on public.mall_directories from anon, authenticated;
revoke all on public.mall_directory_stores from anon, authenticated;
grant select, insert, update, delete on public.mall_directories to service_role;
grant select, insert, update, delete on public.mall_directory_stores to service_role;

-- Replaces one directory's stores in a single transaction and stamps the import.
-- p_stores: [{ "name", "name_key", "lot", "category", "detail_url" }, ...]
create or replace function public.replace_mall_directory(p_place_id text, p_name text, p_source_url text, p_stores jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_count int;
begin
  insert into mall_directories (place_id, name, source_url)
  values (p_place_id, p_name, p_source_url)
  on conflict (place_id) do update set name = excluded.name, source_url = excluded.source_url, updated_at = now()
  returning id into v_id;

  delete from mall_directory_stores where directory_id = v_id;

  insert into mall_directory_stores (directory_id, name, name_key, lot, category, detail_url)
  select v_id, s->>'name', s->>'name_key', s->>'lot', s->>'category', s->>'detail_url'
    from jsonb_array_elements(p_stores) s
   where coalesce(s->>'name', '') <> '' and coalesce(s->>'name_key', '') <> '';
  get diagnostics v_count = row_count;

  update mall_directories
     set imported_at = now(), store_count = v_count, last_error = null, last_error_at = null, updated_at = now()
   where id = v_id;
  return v_count;
end;
$$;

-- Records a failed import; the stores and the last good import date are kept.
create or replace function public.record_mall_import_error(p_place_id text, p_name text, p_source_url text, p_error text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into mall_directories (place_id, name, source_url, last_error, last_error_at)
  values (p_place_id, p_name, p_source_url, p_error, now())
  on conflict (place_id) do update
    set last_error = excluded.last_error, last_error_at = excluded.last_error_at, updated_at = now();
end;
$$;

revoke execute on function public.replace_mall_directory(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_mall_directory(text, text, text, jsonb) to service_role;
revoke execute on function public.record_mall_import_error(text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_mall_import_error(text, text, text, text) to service_role;
