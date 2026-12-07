begin;

alter table public.saved_labels
  add column parent_is_custom boolean not null default false;

create table public.saved_label_colors (
  user_id uuid not null references auth.users (id) on delete cascade,
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, color)
);

alter table public.saved_label_colors enable row level security;
revoke all on public.saved_label_colors from public, anon, authenticated;
grant select, insert on public.saved_label_colors to authenticated;

create policy "Read own label colors" on public.saved_label_colors
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own label colors" on public.saved_label_colors
  for insert to authenticated with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
commit;
