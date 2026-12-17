create table public.media (
  id integer generated always as identity primary key,
  title text not null,
  category text not null check (category in ('anime', 'manga'))
);

alter table public.media enable row level security;

grant select on table public.media to anon, authenticated;

create policy "Read test catalog"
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
  primary key (user_id, media_id)
);

alter table public.user_list_entries enable row level security;

grant select, insert, update, delete
on public.user_list_entries to authenticated;

create policy "Users manage their own list"
on public.user_list_entries
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
