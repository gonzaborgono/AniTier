begin;

alter table public.media drop constraint if exists media_category_check;
alter table public.media add constraint media_category_check
  check (category in ('anime', 'manga', 'manhwa', 'light_novel'));

alter table public.user_list_entries add column if not exists added_at timestamptz;
alter table public.user_list_entries alter column added_at set default now();
alter table public.user_list_entries drop constraint if exists user_list_entries_status_check;
alter table public.user_list_entries add constraint user_list_entries_status_check
  check (status in ('in_progress', 'finished', 'planning'));
alter table public.user_list_entries drop constraint if exists user_list_entries_planning_rating_check;
alter table public.user_list_entries add constraint user_list_entries_planning_rating_check
  check (status <> 'planning' or rating is null);
alter table public.user_list_entries drop constraint if exists user_list_entries_finished_rating_check;
alter table public.user_list_entries add constraint user_list_entries_finished_rating_check
  check (status <> 'finished' or rating is not null) not valid;
do $$
begin
  if not exists (select 1 from public.user_list_entries where status = 'finished' and rating is null) then
    alter table public.user_list_entries validate constraint user_list_entries_finished_rating_check;
  end if;
end;
$$;

create or replace function public.import_my_watchlist(entries_json jsonb)
returns table (media_id integer, added_at timestamptz)
language sql security invoker set search_path = ''
as $$
  with input as (
    select * from jsonb_to_recordset(entries_json) as entry(
      media_id integer, rating numeric, status text, tiebreaker_order integer, added_at timestamptz
    )
  )
  insert into public.user_list_entries as existing
    (user_id, media_id, rating, status, tiebreaker_order, added_at)
  select auth.uid(), input.media_id, input.rating, input.status, input.tiebreaker_order,
    coalesce(input.added_at, now()) from input
  on conflict (user_id, media_id) do update set
    rating = excluded.rating, status = excluded.status, tiebreaker_order = excluded.tiebreaker_order,
    added_at = coalesce(existing.added_at, (select i.added_at from input i where i.media_id = existing.media_id))
  returning existing.media_id, existing.added_at;
$$;
revoke execute on function public.import_my_watchlist(jsonb) from public, anon, authenticated;
grant execute on function public.import_my_watchlist(jsonb) to authenticated;

create or replace function public.read_profile_summary(target_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', p.user_id, 'username', p.username, 'avatar_path', p.avatar_path, 'avatar_version', p.avatar_version,
    'stats', (
      select jsonb_build_object(
        'total', count(*), 'anime', count(*) filter (where m.category = 'anime'),
        'manga', count(*) filter (where m.category = 'manga'),
        'manhwa', count(*) filter (where m.category = 'manhwa'),
        'lightNovel', count(*) filter (where m.category = 'light_novel'),
        'average', round(avg(e.rating), 2),
        'finished', count(*) filter (where e.status = 'finished'),
        'inProgress', count(*) filter (where e.status = 'in_progress'),
        'planning', count(*) filter (where e.status = 'planning')
      ) from public.user_list_entries e join public.media m on m.id = e.media_id
      where e.user_id = p.user_id
    ),
    'top', (
      select coalesce(jsonb_agg(to_jsonb(top_entry) order by top_entry.position), '[]'::jsonb)
      from (
        select m.id, m.title, m.year, m.category, m.img, m.source_url,
          e.rating, e.status, e.tiebreaker_order,
          row_number() over (order by e.rating desc,
            case when e.rating = 10 then e.tiebreaker_order end nulls last, m.title, m.id) as position
        from public.user_list_entries e join public.media m on m.id = e.media_id
        where e.user_id = p.user_id and e.rating is not null
        order by position limit 10
      ) top_entry
    )
  ) from public.profiles p where p.user_id = target_id and auth.uid() is not null;
$$;

create or replace function public.read_friend_planning(target_id uuid)
returns table (id integer, title text, year integer, category text, img text,
  source_url text, rating numeric, status text, tiebreaker_order integer, alternative_titles text[])
language sql stable security definer set search_path = ''
as $$
  select m.id, m.title, m.year, m.category, m.img, m.source_url,
    e.rating, e.status, e.tiebreaker_order, m.alternative_titles
  from public.user_list_entries e join public.media m on m.id = e.media_id
  where auth.uid() is not null and e.user_id = target_id and e.status = 'planning'
    and (target_id = auth.uid() or exists (
      select 1 from public.friendships f
      where f.user_low = least(auth.uid(), target_id)
        and f.user_high = greatest(auth.uid(), target_id)
        and f.accepted_at is not null
    ));
$$;
revoke execute on function public.read_friend_planning(uuid) from public, anon, authenticated;
grant execute on function public.read_friend_planning(uuid) to authenticated;

alter table public.catalog_requests alter column category drop expression if exists;
alter table public.catalog_requests alter column category set not null;
alter table public.catalog_requests drop constraint if exists catalog_requests_category_check;
alter table public.catalog_requests add constraint catalog_requests_category_check
  check (category in ('anime', 'manga', 'manhwa', 'light_novel')
    and (category = 'anime') = (split_part(source_url, '/', 4) = 'anime'));

create or replace function public.infer_request_category()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  new.category := coalesce(new.category, split_part(new.source_url, '/', 4));
  return new;
end;
$$;
revoke execute on function public.infer_request_category() from public, anon, authenticated;
drop trigger if exists infer_request_category on public.catalog_requests;
create trigger infer_request_category before insert on public.catalog_requests
for each row execute function public.infer_request_category();

create or replace function public.submit_catalog_request(
  request_url text, request_message text, request_title text, request_alternative_titles text[],
  request_year integer, request_img text, request_category text
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform public.submit_catalog_request(request_url, request_message, request_title,
    request_alternative_titles, request_year, request_img);
  if request_category is not null then
    update public.catalog_requests set category = request_category
    where user_id = auth.uid() and source_url = request_url and status = 'pending';
  end if;
end;
$$;
revoke execute on function public.submit_catalog_request(text, text, text, text[], integer, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_catalog_request(text, text, text, text[], integer, text, text)
  to authenticated;

commit;
