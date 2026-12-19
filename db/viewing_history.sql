begin;

alter table public.user_list_entries
  add column if not exists started_on date,
  add column if not exists finished_on date,
  add column if not exists rewatches integer not null default 0;
alter table public.user_list_entries drop constraint if exists user_list_entries_viewing_dates_check;
alter table public.user_list_entries add constraint user_list_entries_viewing_dates_check
  check ((started_on is null or isfinite(started_on))
    and (finished_on is null or (isfinite(finished_on) and started_on is not null and started_on <= finished_on)));
alter table public.user_list_entries drop constraint if exists user_list_entries_rewatches_check;
alter table public.user_list_entries add constraint user_list_entries_rewatches_check check (rewatches >= 0);

create or replace function public.import_my_watchlist_with_history(entries_json jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$
  with input as (
    select entry.*, item.value ? 'started_on' or item.value ? 'finished_on' as has_dates,
      item.value ? 'rewatches' as has_rewatches
    from jsonb_array_elements(entries_json) as item(value)
    cross join lateral jsonb_to_record(item.value) as entry(
      media_id integer, rating numeric, status text, tiebreaker_order integer, added_at timestamptz,
      started_on date, finished_on date, rewatches integer
    )
  ), saved as (
    insert into public.user_list_entries as existing
      (user_id, media_id, rating, status, tiebreaker_order, added_at, started_on, finished_on, rewatches)
    select auth.uid(), input.media_id, input.rating, input.status, input.tiebreaker_order,
      coalesce(input.added_at, now()), input.started_on, input.finished_on, coalesce(input.rewatches, 0)
    from input
    on conflict (user_id, media_id) do update set
      rating = excluded.rating, status = excluded.status, tiebreaker_order = excluded.tiebreaker_order,
      added_at = coalesce(existing.added_at, (select i.added_at from input i where i.media_id = existing.media_id)),
      started_on = case when (select i.has_dates from input i where i.media_id = existing.media_id)
        then excluded.started_on else existing.started_on end,
      finished_on = case when (select i.has_dates from input i where i.media_id = existing.media_id)
        then excluded.finished_on else existing.finished_on end,
      rewatches = case when (select i.has_rewatches from input i where i.media_id = existing.media_id)
        then excluded.rewatches else existing.rewatches end
    returning existing.media_id, existing.added_at, existing.started_on, existing.finished_on, existing.rewatches
  )
  select coalesce(jsonb_agg(to_jsonb(saved)), '[]'::jsonb) from saved;
$$;
revoke execute on function public.import_my_watchlist_with_history(jsonb) from public, anon, authenticated;
grant execute on function public.import_my_watchlist_with_history(jsonb) to authenticated;

create or replace function public.read_friend_titles_with_history(target_id uuid, planning_view boolean)
returns table (id integer, title text, year integer, category text, img text,
  source_url text, rating numeric, status text, tiebreaker_order integer, alternative_titles text[],
  started_on date, finished_on date, rewatches integer)
language sql stable security definer set search_path = ''
as $$
  select titles.*, e.started_on, e.finished_on, e.rewatches
  from (
    select * from public.read_friend_ranking(target_id) where not planning_view
    union all
    select * from public.read_friend_planning(target_id) where planning_view
  ) as titles
  join public.user_list_entries e on e.media_id = titles.id and e.user_id = target_id;
$$;
revoke execute on function public.read_friend_titles_with_history(uuid, boolean) from public, anon, authenticated;
grant execute on function public.read_friend_titles_with_history(uuid, boolean) to authenticated;

create or replace function public.read_profile_summary_with_history(target_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  summary jsonb := public.read_profile_summary(target_id);
  with_history jsonb;
begin
  if summary is null or auth.uid() is null then return summary; end if;
  if target_id = auth.uid() or exists (
    select 1 from public.friendships f
    where f.user_low = least(auth.uid(), target_id) and f.user_high = greatest(auth.uid(), target_id)
      and f.accepted_at is not null
  ) then
    select coalesce(jsonb_agg(item.value || jsonb_build_object(
      'started_on', e.started_on, 'finished_on', e.finished_on, 'rewatches', e.rewatches
    ) order by item.ordinality), '[]'::jsonb) into with_history
    from jsonb_array_elements(summary -> 'top') with ordinality as item(value, ordinality)
    join public.user_list_entries e on e.user_id = target_id and e.media_id = (item.value ->> 'id')::integer;
    return jsonb_set(summary, '{top}', with_history);
  end if;
  return summary;
end;
$$;
revoke execute on function public.read_profile_summary_with_history(uuid) from public, anon, authenticated;
grant execute on function public.read_profile_summary_with_history(uuid) to authenticated;

commit;
