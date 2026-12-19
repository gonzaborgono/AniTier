begin;

create table if not exists catalog_admin.operators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table catalog_admin.operators enable row level security;
revoke all on catalog_admin.operators from public, anon, authenticated, service_role;

alter table public.catalog_requests
  add column if not exists resolved_media_id integer references public.media(id) on delete set null;

create or replace function catalog_admin.require_operator()
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from catalog_admin.operators where user_id = auth.uid()
  ) then
    raise exception 'Catalog administrator access required.' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function catalog_admin.require_operator() from public, anon, authenticated, service_role;

create or replace function public.admin_catalog_snapshot()
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform catalog_admin.require_operator();
  return jsonb_build_object(
    'media', (select coalesce(jsonb_agg(to_jsonb(m) order by lower(m.title), m.id), '[]'::jsonb)
      from public.media m),
    'requests', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('username', p.username)
      order by r.created_at desc), '[]'::jsonb)
      from public.catalog_requests r join public.profiles p on p.user_id = r.user_id)
  );
end;
$$;

create or replace function public.admin_save_catalog(p_media_changes jsonb, p_request_changes jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  change jsonb;
  entry public.media;
  request_row public.catalog_requests;
  entry_id integer;
  saved_id integer;
  outcome text;
  new_ids jsonb := '{}'::jsonb;
  next_status text;
begin
  perform catalog_admin.require_operator();
  if jsonb_typeof(p_media_changes) is distinct from 'array'
    or jsonb_typeof(p_request_changes) is distinct from 'array' then
    raise exception 'Invalid catalog changes.' using errcode = '22023';
  end if;

  if jsonb_array_length(p_media_changes) > 0 then
    lock table public.media in share row exclusive mode;
  end if;

  for change in select value from jsonb_array_elements(p_media_changes) loop
    entry_id := (change ->> 'id')::integer;
    if entry_id < 0 and change ->> 'operation' = 'insert' then
      entry := catalog_admin.parse_media(change -> 'values', null::public.media);
      select media_id, result into saved_id, outcome
      from catalog_admin.insert_media(entry.title, entry.category, entry.year,
        entry.img, entry.alternative_titles, entry.source_url);
      if outcome <> 'inserted' then
        raise exception 'Catalog match already exists for %. Refresh and review.', entry.title using errcode = '23505';
      end if;
      new_ids := new_ids || jsonb_build_object(entry_id::text, saved_id);
    elsif entry_id > 0 and change ->> 'operation' in ('update', 'delete') then
      select * into entry from public.media where id = entry_id for update;
      if not found or to_jsonb(entry) is distinct from change -> 'before' then
        raise exception 'Catalog entry % changed. Refresh and review.', entry_id using errcode = '40001';
      end if;
      if change ->> 'operation' = 'delete' then
        perform catalog_admin.delete_media(entry_id);
      else
        perform catalog_admin.update_media(entry_id, change -> 'values');
      end if;
    else
      raise exception 'Invalid media operation.' using errcode = '22023';
    end if;
  end loop;

  for change in select value from jsonb_array_elements(p_request_changes) loop
    select * into request_row from public.catalog_requests
    where id = (change ->> 'id')::bigint for update;
    if not found or request_row.status is distinct from change ->> 'before_status'
      or request_row.resolved_media_id is distinct from (change ->> 'before_media_id')::integer then
      raise exception 'Catalog request changed. Refresh and review.' using errcode = '40001';
    end if;
    next_status := change ->> 'status';
    saved_id := (change ->> 'media_id')::integer;
    if saved_id < 0 then
      saved_id := (new_ids ->> saved_id::text)::integer;
    end if;
    if next_status = 'approved' then
      if saved_id is null or not exists (select 1 from public.media where id = saved_id) then
        raise exception 'Select a catalog entry before approving a request.' using errcode = '22023';
      end if;
    elsif next_status in ('pending', 'declined') then
      saved_id := null;
    else
      raise exception 'Invalid request status.' using errcode = '22023';
    end if;
    update public.catalog_requests set status = next_status, resolved_media_id = saved_id
    where id = request_row.id;
  end loop;
  return public.admin_catalog_snapshot();
end;
$$;

revoke execute on function public.admin_catalog_snapshot(), public.admin_save_catalog(jsonb, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_catalog_snapshot(), public.admin_save_catalog(jsonb, jsonb)
  to authenticated;

commit;
