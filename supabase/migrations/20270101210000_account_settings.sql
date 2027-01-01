begin;
-- Look and order of accounts. Balances and bookings stay in the existing tables.
create table if not exists public.account_settings (
  account_id uuid primary key,
  user_id uuid not null default auth.uid(),
  color text not null default 'rose' check (color ~ '^[a-z]{1,20}$'),
  icon text not null default 'auto' check (icon ~ '^[a-z]{1,20}$'),
  digits text check (digits ~ '^[0-9]{4}$'),
  position int not null default 1000,
  foreign key (account_id, user_id) references public.accounts(id, user_id) on delete cascade
);
create index if not exists account_settings_user on public.account_settings(user_id);
alter table public.account_settings enable row level security;
drop policy if exists "Users manage their own account settings" on public.account_settings;
create policy "Users manage their own account settings" on public.account_settings
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.account_settings from public, anon, authenticated;
grant select, insert, update on public.account_settings to authenticated;
notify pgrst, 'reload schema';
commit;
