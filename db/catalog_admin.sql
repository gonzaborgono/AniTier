begin;

create schema if not exists catalog_admin;
revoke all on schema catalog_admin from public, anon, authenticated, service_role;

create unique index if not exists media_title_category_year_key
on public.media (lower(btrim(title)), category, year) nulls not distinct;

create or replace function catalog_admin.parse_media(
  values_json jsonb,
  previous_entry public.media
)
returns public.media
language plpgsql
security invoker
set search_path = ''
as $$
declare
  entry public.media;
begin
  if jsonb_typeof(values_json) is distinct from 'object'
    or values_json - array['title', 'category', 'year', 'img', 'alternative_titles', 'source_url'] <> '{}'::jsonb
    or (values_json ? 'title' and jsonb_typeof(values_json -> 'title') <> 'string')
    or (values_json ? 'category' and jsonb_typeof(values_json -> 'category') <> 'string')
    or (values_json ? 'year' and jsonb_typeof(values_json -> 'year') not in ('number', 'null'))
    or (values_json ? 'img' and jsonb_typeof(values_json -> 'img') not in ('string', 'null'))
    or (values_json ? 'source_url' and jsonb_typeof(values_json -> 'source_url') not in ('string', 'null'))
    or (values_json ? 'alternative_titles' and jsonb_typeof(values_json -> 'alternative_titles') <> 'array')
  then
    raise exception 'Invalid catalog entry or field type.' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(values_json -> 'alternative_titles') as item
    where jsonb_typeof(item.value) <> 'string'
  ) then
    raise exception 'Alternative titles must be strings.' using errcode = '22023';
  end if;

  entry := jsonb_populate_record(previous_entry, values_json);
  entry.title := btrim(entry.title);
  entry.category := lower(btrim(entry.category));
  entry.img := nullif(btrim(entry.img), '');
  entry.source_url := nullif(btrim(entry.source_url), '');

  if entry.title is null or entry.title = ''
    or entry.category is null or entry.category not in ('anime', 'manga', 'manhwa', 'light_novel')
  then
    raise exception 'A title and valid category are required.' using errcode = '22023';
  end if;

  if entry.img is not null and entry.img !~ '^https://[^[:space:]]+$' then
    raise exception 'The cover must be an HTTPS URL.' using errcode = '22023';
  end if;

  select coalesce(array_agg(alias.title order by alias.first_position), '{}')
  into entry.alternative_titles
  from (
    select distinct on (lower(btrim(name)))
      btrim(name) as title, ordinality as first_position
    from unnest(entry.alternative_titles) with ordinality as names(name, ordinality)
    where btrim(name) <> '' and lower(btrim(name)) <> lower(entry.title)
    order by lower(btrim(name)), ordinality
  ) as alias;

  return entry;
end;
$$;

create or replace function catalog_admin.matching_media(entry public.media)
returns integer[]
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(array_agg(media.id order by media.id), '{}')
  from public.media
  where media.id is distinct from entry.id
    and media.category = entry.category
    and (media.year = entry.year or media.year is null or entry.year is null)
    and exists (
      select 1
      from unnest(array_prepend(media.title, media.alternative_titles)) as existing(name)
      join unnest(array_prepend(entry.title, entry.alternative_titles)) as candidate(name)
        on lower(btrim(existing.name)) = lower(btrim(candidate.name))
    );
$$;

drop function if exists catalog_admin.insert_media(text, text, integer, text, text[]);
create or replace function catalog_admin.insert_media(
  p_title text,
  p_category text,
  p_year integer default null,
  p_img text default null,
  p_alternative_titles text[] default '{}',
  p_source_url text default null
)
returns table (media_id integer, result text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  entry public.media;
  matches integer[];
begin
  lock table public.media in share row exclusive mode;

  entry := catalog_admin.parse_media(
    jsonb_build_object(
      'title', p_title,
      'category', p_category,
      'year', p_year,
      'img', p_img,
      'source_url', p_source_url,
      'alternative_titles', coalesce(p_alternative_titles, '{}')
    ),
    null::public.media
  );
  matches := catalog_admin.matching_media(entry);

  if cardinality(matches) > 1 then
    return query select null::integer, 'ambiguous'::text;
  elsif cardinality(matches) = 1 then
    return query select matches[1], 'existing'::text;
  else
    insert into public.media (title, category, year, img, alternative_titles, source_url)
    values (entry.title, entry.category, entry.year, entry.img, entry.alternative_titles, entry.source_url)
    returning id into media_id;
    result := 'inserted';
    return next;
  end if;
end;
$$;

create or replace function catalog_admin.update_media(p_id integer, changes jsonb)
returns public.media
language plpgsql
security invoker
set search_path = ''
as $$
declare
  entry public.media;
begin
  lock table public.media in share row exclusive mode;
  select * into strict entry from public.media where id = p_id;
  entry := catalog_admin.parse_media(changes, entry);

  if cardinality(catalog_admin.matching_media(entry)) > 0 then
    raise exception 'These titles match another catalog entry.' using errcode = '23505';
  end if;

  update public.media
  set title = entry.title,
    category = entry.category,
    year = entry.year,
    img = entry.img,
    source_url = entry.source_url,
    alternative_titles = entry.alternative_titles
  where id = p_id
  returning * into entry;
  return entry;
end;
$$;

create or replace function catalog_admin.add_media_alias(p_id integer, p_alias text)
returns public.media
language plpgsql
security invoker
set search_path = ''
as $$
declare
  aliases text[];
begin
  if p_alias is null or btrim(p_alias) = '' then
    raise exception 'An alternative title is required.' using errcode = '22023';
  end if;

  lock table public.media in share row exclusive mode;
  select alternative_titles into strict aliases from public.media where id = p_id;

  return catalog_admin.update_media(
    p_id,
    jsonb_build_object('alternative_titles', array_append(aliases, p_alias))
  );
end;
$$;

create or replace function catalog_admin.delete_media(p_id integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.media where id = p_id;
  return found;
end;
$$;

create or replace function catalog_admin.import_media(entries_json jsonb)
returns table (input_title text, media_id integer, result text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item jsonb;
  entry public.media;
begin
  if jsonb_typeof(entries_json) is distinct from 'array' then
    raise exception 'The import must be a JSON array.' using errcode = '22023';
  end if;

  for item in select value from jsonb_array_elements(entries_json) loop
    entry := catalog_admin.parse_media(item, null::public.media);

    return query
      select entry.title, saved.media_id, saved.result
      from catalog_admin.insert_media(
        entry.title, entry.category, entry.year, entry.img, entry.alternative_titles, entry.source_url
      ) as saved;
  end loop;
end;
$$;

revoke execute on all functions in schema catalog_admin from public, anon, authenticated, service_role;

commit;
