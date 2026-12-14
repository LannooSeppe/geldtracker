begin;

create table if not exists public.saved_label_preferences (
  user_id uuid not null references auth.users (id) on delete cascade,
  label_name text not null check (label_name = btrim(label_name) and char_length(label_name) between 1 and 100),
  favorite boolean not null default false,
  position integer check (position >= 0),
  primary key (user_id, label_name)
);

alter table public.saved_label_preferences enable row level security;
revoke all on public.saved_label_preferences from public, anon, authenticated;
grant select, insert, update on public.saved_label_preferences to authenticated;

drop policy if exists "Manage own label preferences" on public.saved_label_preferences;
create policy "Manage own label preferences" on public.saved_label_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
commit;
