begin;

create or replace function public.create_account_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_name text := btrim(new.raw_user_meta_data ->> 'username');
begin
  if chosen_name is null then
    chosen_name := 'Member-' || replace(new.id::text, '-', '');
  elsif char_length(chosen_name) not between 2 and 32 then
    raise exception 'Invalid username length';
  end if;

  insert into public.profiles (user_id, username) values (new.id, chosen_name);
  return new;
end;
$$;

revoke execute on function public.create_account_profile() from public, anon, authenticated;

create or replace trigger create_account_profile
after insert on auth.users
for each row execute function public.create_account_profile();

with previous_names as (
  select id, created_at,
    btrim(coalesce(raw_user_meta_data ->> 'username', raw_user_meta_data ->> 'display_name')) as username
  from auth.users
),
ranked_names as (
  select id, username,
    row_number() over (partition by lower(username) order by created_at, id) as name_rank
  from previous_names
)
insert into public.profiles (user_id, username)
select id, case
  when name_rank = 1 and char_length(username) between 2 and 32
    and username !~ '[[:cntrl:]]'
    and not exists (
      select 1 from public.profiles as profile
      where lower(profile.username) = lower(ranked_names.username)
    ) then username
  else 'Member-' || replace(id::text, '-', '')
end
from ranked_names
where not exists (
  select 1 from public.profiles as profile where profile.user_id = ranked_names.id
)
on conflict (user_id) do nothing;

create or replace function public.is_username_available(requested_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(char_length(btrim(requested_username)) between 2 and 32, false)
    and requested_username !~ '[[:cntrl:]]'
    and not exists (
      select 1 from public.profiles
      where lower(username) = lower(btrim(requested_username))
    );
$$;

revoke execute on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

create or replace function public.search_catalog(search_text text, media_category text)
returns table (id integer, title text, year integer, category text, img text)
language sql
stable
security invoker
set search_path = ''
as $$
  with search as (
    select lower(btrim(search_text)) as term
  )
  select media.id, media.title, media.year, media.category, media.img
  from public.media
  cross join search
  where media.category = media_category
    and search.term <> ''
    and (
      strpos(lower(media.title), search.term) > 0
      or exists (
        select 1
        from unnest(media.alternative_titles) as alias(title)
        where strpos(lower(alias.title), search.term) > 0
      )
    )
  order by media.title, media.id
  limit 20;
$$;

revoke execute on function public.search_catalog(text, text) from public;
grant execute on function public.search_catalog(text, text) to anon, authenticated;

create or replace function public.reorder_my_tens(ordered_media_ids integer[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  updated_rows integer;
begin
  if account_id is null then
    raise exception 'Sign in to reorder your ratings.' using errcode = '42501';
  end if;

  if ordered_media_ids is null or cardinality(ordered_media_ids) < 2 or
     cardinality(ordered_media_ids) <> (
       select count(distinct item.media_id)
       from unnest(ordered_media_ids) as item(media_id)
     ) then
    raise exception 'Provide at least two distinct titles.' using errcode = '22023';
  end if;

  update public.user_list_entries as entry
  set tiebreaker_order = item.position::integer
  from unnest(ordered_media_ids) with ordinality as item(media_id, position)
  where entry.user_id = account_id
    and entry.media_id = item.media_id
    and entry.rating = 10;

  get diagnostics updated_rows = row_count;
  if updated_rows <> cardinality(ordered_media_ids) then
    raise exception 'Every title must have a rating of 10 in your list.' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function public.reorder_my_tens(integer[]) from public, anon;
grant execute on function public.reorder_my_tens(integer[]) to authenticated;

commit;
