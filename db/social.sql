begin;

alter table public.media add column if not exists source_url text
  check (source_url ~ '^https://(myanimelist[.]net|anilist[.]co)/(anime|manga)/[1-9][0-9]*(/[^?#[:space:]]*)?$');

alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists avatar_version uuid;
alter table public.profiles drop constraint if exists profiles_check;
alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_path is null or avatar_path ~ ('^' || user_id::text || '/(avatar|[a-f0-9-]+)[.]jpg$'));

drop policy if exists "Users read their own profile" on public.profiles;
drop policy if exists "Read member profiles" on public.profiles;
create policy "Read member profiles" on public.profiles for select
to authenticated using (true);

grant update (username, avatar_path, avatar_version) on public.profiles to authenticated;
drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles for update
to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 524288,
  allowed_mime_types = array['image/jpeg'];

drop policy if exists "Upload own avatar" on storage.objects;
create policy "Upload own avatar" on storage.objects for insert
to authenticated with check (
  bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg'
  and exists (select 1 from public.profiles where user_id = (select auth.uid()))
);
drop policy if exists "Replace own avatar" on storage.objects;
create policy "Replace own avatar" on storage.objects for update
to authenticated using (
  bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg'
) with check (
  bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg'
  and exists (select 1 from public.profiles where user_id = (select auth.uid()))
);
drop policy if exists "List own avatars" on storage.objects;
create policy "List own avatars" on storage.objects for select
to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Delete own avatars" on storage.objects;
create policy "Delete own avatars" on storage.objects for delete
to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);

create table if not exists public.friendships (
  user_low uuid references public.profiles(user_id) on delete cascade,
  user_high uuid references public.profiles(user_id) on delete cascade,
  requested_by uuid not null check (requested_by in (user_low, user_high)),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_low, user_high),
  check (user_low < user_high)
);
create index if not exists friendships_user_high_idx on public.friendships(user_high);
alter table public.friendships enable row level security;
revoke all on public.friendships from public, anon, authenticated;
grant select on public.friendships to authenticated;
drop policy if exists "Read own friendships" on public.friendships;
create policy "Read own friendships" on public.friendships for select
to authenticated using ((select auth.uid()) in (user_low, user_high));

create or replace function public.send_friend_request(target_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare sender uuid := auth.uid();
begin
  if sender is null or target_id is null or sender = target_id then
    raise exception 'Invalid friend request.' using errcode = '22023';
  end if;
  insert into public.friendships (user_low, user_high, requested_by)
  values (least(sender, target_id), greatest(sender, target_id), sender)
  on conflict (user_low, user_high) do nothing;
end;
$$;

create or replace function public.respond_friend_request(target_id uuid, accept_request boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare recipient uuid := auth.uid();
begin
  if recipient is null or target_id is null or recipient = target_id then
    raise exception 'Invalid friend request.' using errcode = '22023';
  end if;
  if accept_request then
    update public.friendships set accepted_at = now()
    where user_low = least(recipient, target_id) and user_high = greatest(recipient, target_id)
      and requested_by = target_id and accepted_at is null;
  else
    delete from public.friendships
    where user_low = least(recipient, target_id) and user_high = greatest(recipient, target_id);
  end if;
  if not found then raise exception 'Friendship is no longer available.'; end if;
end;
$$;

drop function if exists public.read_friendships();
create function public.read_friendships()
returns table (user_id uuid, username text, avatar_path text, avatar_version uuid, relationship text)
language sql stable security invoker set search_path = ''
as $$
  select profile.user_id, profile.username, profile.avatar_path, profile.avatar_version,
    case when friendship.accepted_at is not null then 'friend'
      when friendship.requested_by = auth.uid() then 'outgoing'
      else 'incoming' end
  from public.friendships friendship
  join public.profiles profile on profile.user_id =
    case when friendship.user_low = auth.uid() then friendship.user_high else friendship.user_low end
  order by profile.username;
$$;

drop function if exists public.search_members(text);
create function public.search_members(search_text text)
returns table (user_id uuid, username text, avatar_path text, avatar_version uuid)
language sql stable security invoker set search_path = ''
as $$
  select p.user_id, p.username, p.avatar_path, p.avatar_version from public.profiles p
  where p.user_id <> auth.uid()
    and char_length(btrim(search_text)) >= 2
    and strpos(lower(p.username), lower(btrim(search_text))) > 0
  order by p.username limit 20;
$$;

create or replace function public.read_profile_summary(target_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', p.user_id, 'username', p.username, 'avatar_path', p.avatar_path, 'avatar_version', p.avatar_version,
    'stats', (
      select jsonb_build_object(
        'total', count(*), 'anime', count(*) filter (where m.category = 'anime'),
        'manga', count(*) filter (where m.category = 'manga'),
        'average', round(avg(e.rating), 2),
        'finished', count(*) filter (where e.status = 'finished'),
        'inProgress', count(*) filter (where e.status = 'in_progress')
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

drop function if exists public.read_friend_ranking(uuid);
create function public.read_friend_ranking(target_id uuid)
returns table (id integer, title text, year integer, category text, img text,
  source_url text, rating numeric, status text, tiebreaker_order integer, alternative_titles text[])
language sql stable security definer set search_path = ''
as $$
  select m.id, m.title, m.year, m.category, m.img, m.source_url,
    e.rating, e.status, e.tiebreaker_order, m.alternative_titles
  from public.user_list_entries e join public.media m on m.id = e.media_id
  where auth.uid() is not null and e.user_id = target_id and e.rating is not null
    and (target_id = auth.uid() or exists (
      select 1 from public.friendships f
      where f.user_low = least(auth.uid(), target_id)
        and f.user_high = greatest(auth.uid(), target_id)
        and f.accepted_at is not null
    ));
$$;

create table if not exists public.catalog_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(user_id) on delete cascade default auth.uid(),
  source_url text not null check (
    source_url ~ '^https://(myanimelist[.]net|anilist[.]co)/(anime|manga)/[1-9][0-9]*(/[^?#[:space:]]*)?$'
    and char_length(source_url) <= 500
  ),
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now()
);
alter table public.catalog_requests
  add column if not exists title text check (char_length(btrim(title)) between 1 and 300),
  add column if not exists alternative_titles text[] not null default '{}' check (cardinality(alternative_titles) <= 20),
  add column if not exists year integer check (year between 1800 and 2100),
  add column if not exists img text check (char_length(img) <= 2000 and img ~ '^https://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$'),
  add column if not exists category text generated always as (split_part(source_url, '/', 4)) stored;
create index if not exists catalog_requests_user_idx on public.catalog_requests(user_id, created_at desc);
alter table public.catalog_requests enable row level security;
revoke all on public.catalog_requests from public, anon, authenticated;
grant select on public.catalog_requests to authenticated;
drop policy if exists "Read own catalog requests" on public.catalog_requests;
create policy "Read own catalog requests" on public.catalog_requests for select
to authenticated using (user_id = (select auth.uid()));

create or replace function public.submit_catalog_request(
  request_url text, request_message text, request_title text,
  request_alternative_titles text[], request_year integer, request_img text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare account_id uuid := auth.uid();
begin
  if account_id is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(account_id::text, 0));
  if (select count(*) from public.catalog_requests where user_id = account_id
      and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Daily request limit reached.' using errcode = '22023';
  end if;
  if exists (select 1 from public.catalog_requests where user_id = account_id
      and source_url = request_url and status = 'pending') then
    raise exception 'Request already pending.' using errcode = '23505';
  end if;
  if exists (select 1 from unnest(request_alternative_titles) as alias(title)
      where title is null or char_length(btrim(title)) not between 1 and 300) then
    raise exception 'Invalid alternative title.' using errcode = '22023';
  end if;
  insert into public.catalog_requests(user_id, source_url, message, title, alternative_titles, year, img)
  values (account_id, request_url, btrim(coalesce(request_message, '')),
    nullif(btrim(request_title), ''), coalesce(request_alternative_titles, '{}'),
    request_year, nullif(btrim(request_img), ''));
end;
$$;

create or replace function public.submit_catalog_request(request_url text, request_message text)
returns void language sql security invoker set search_path = ''
as $$
  select public.submit_catalog_request(request_url, request_message, null, '{}', null, null);
$$;

revoke execute on function public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean), public.read_friendships(),
  public.search_members(text), public.read_profile_summary(uuid),
  public.read_friend_ranking(uuid), public.submit_catalog_request(text, text),
  public.submit_catalog_request(text, text, text, text[], integer, text)
  from public, anon, authenticated;
grant execute on function public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean), public.read_friendships(),
  public.search_members(text), public.read_profile_summary(uuid),
  public.read_friend_ranking(uuid), public.submit_catalog_request(text, text),
  public.submit_catalog_request(text, text, text, text[], integer, text)
  to authenticated;

drop function if exists public.read_community_ranking();
create function public.read_community_ranking()
returns table (
  id integer, title text, year integer, category text, img text,
  alternative_titles text[], average_rating numeric, vote_count bigint,
  finished_votes bigint, rank_position bigint, source_url text
)
language sql stable security definer set search_path = ''
as $$
  with totals as (
    select entries.media_id, round(avg(entries.rating), 2) as average_rating,
      count(*) as vote_count,
      count(*) filter (where entries.status = 'finished') as finished_votes
    from public.user_list_entries entries
    where entries.rating is not null
    group by entries.media_id
    having count(*) >= (select minimum_votes from public.community_settings)
  )
  select m.id, m.title, m.year, m.category, m.img, m.alternative_titles,
    totals.average_rating, totals.vote_count, totals.finished_votes,
    row_number() over (order by totals.average_rating desc, totals.vote_count desc, m.title, m.id),
    m.source_url
  from totals join public.media m on m.id = totals.media_id
  order by 10;
$$;
revoke execute on function public.read_community_ranking() from public, anon, authenticated;
grant execute on function public.read_community_ranking() to anon, authenticated;

alter table public.community_settings
  add column if not exists ranking_revision bigint not null default 0;

create or replace function public.bump_community_revision()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.community_settings set ranking_revision = ranking_revision + 1
  where singleton = true;
  return null;
end;
$$;

revoke execute on function public.bump_community_revision() from public, anon, authenticated;

drop trigger if exists community_ratings_changed on public.user_list_entries;
create trigger community_ratings_changed
after insert or delete or update of rating, status on public.user_list_entries
for each statement execute function public.bump_community_revision();

drop trigger if exists community_catalog_changed on public.media;
create trigger community_catalog_changed
after insert or update or delete on public.media
for each statement execute function public.bump_community_revision();

drop trigger if exists community_minimum_votes_changed on public.community_settings;
create trigger community_minimum_votes_changed
after update of minimum_votes on public.community_settings
for each statement execute function public.bump_community_revision();

create or replace function public.delete_own_account(confirmation text)
returns void language plpgsql security definer set search_path = ''
as $$
declare account_id uuid := auth.uid();
begin
  if account_id is null or confirmation is distinct from 'DELETE' then
    raise exception 'Account deletion requires confirmation.' using errcode = '42501';
  end if;
  if exists (select 1 from storage.objects
    where owner_id = account_id::text or
      (bucket_id = 'avatars' and (storage.foldername(name))[1] = account_id::text)) then
    raise exception 'Remove your avatar files before deleting the account.';
  end if;
  delete from auth.users where id = account_id;
  if not found then raise exception 'Account no longer exists.'; end if;
end;
$$;
revoke execute on function public.delete_own_account(text) from public, anon, authenticated;
grant execute on function public.delete_own_account(text) to authenticated;

commit;
