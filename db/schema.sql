begin;

create table public.media (
  id integer generated always as identity primary key,
  title text not null,
  category text not null check (category in ('anime', 'manga')),
  year integer,
  alternative_titles text[] not null default '{}',
  img text check (img ~ '^https://[^[:space:]]+$')
);

alter table public.media enable row level security;

revoke all on table public.media from public, anon, authenticated;
grant select on table public.media to anon, authenticated;

create policy "Read catalog"
on public.media
for select
to anon, authenticated
using (true);

create table public.user_list_entries (
  user_id uuid references auth.users(id) on delete cascade,
  media_id integer references public.media(id),
  rating numeric(4, 2) check (rating between 1 and 10),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'finished')),
  tiebreaker_order integer check (
    tiebreaker_order is null or (
      tiebreaker_order > 0 and rating is not null and rating = 10
    )
  ),
  primary key (user_id, media_id)
);

alter table public.user_list_entries enable row level security;

revoke all on table public.user_list_entries from public, anon, authenticated;
grant select, insert, update, delete
on public.user_list_entries to authenticated;

create policy "Users manage their own list"
on public.user_list_entries
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (
    username = btrim(username)
    and username !~ '[[:cntrl:]]'
    and (char_length(username) between 2 and 32 or username ~ '^Member-[a-f0-9]{32}$')
  )
);

create unique index profiles_username_key on public.profiles (lower(username));

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;

create policy "Users read their own profile"
on public.profiles for select to authenticated
using (user_id = (select auth.uid()));

create table public.community_settings (
  singleton boolean primary key default true check (singleton),
  minimum_votes integer not null default 0 check (minimum_votes >= 0)
);

insert into public.community_settings default values;

alter table public.community_settings enable row level security;
revoke all on table public.community_settings from public, anon, authenticated;
grant select on table public.community_settings to anon, authenticated;

create policy "Read community settings"
on public.community_settings for select to anon, authenticated
using (true);

commit;
