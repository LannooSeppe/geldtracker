begin;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 60),
  last_name text not null default '' check (char_length(last_name) <= 60),
  accent_hue integer check (accent_hue between 0 and 359),
  cover text not null default 'gradient' check (cover in ('gradient', 'glow', 'lines', 'plain'))
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

drop policy if exists "Manage own profile" on public.profiles;
create policy "Manage own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 98304, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 98304, allowed_mime_types = array['image/jpeg'];

drop policy if exists "Manage own profile avatar" on storage.objects;
create policy "Manage own profile avatar" on storage.objects for all to authenticated
  using (bucket_id = 'profile-avatars' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (bucket_id = 'profile-avatars' and name = (select auth.uid())::text || '/avatar.jpg');

notify pgrst, 'reload schema';
commit;
