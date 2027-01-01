begin;
-- Devices that want a notification. The browser address is private to the owner.
create table if not exists public.push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{20,200}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{10,100}$'),
  budgets boolean not null default true,
  payments boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Users manage their own devices" on public.push_subscriptions;
create policy "Users manage their own devices" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;

-- Only the sender can read these two. No policies, so signed-in users never can.
create table if not exists public.push_config (
  id boolean primary key default true check (id),
  vapid jsonb,
  cron_key uuid not null default gen_random_uuid()
);
insert into public.push_config (id) values (true) on conflict do nothing;
create table if not exists public.push_sent (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (char_length(key) <= 200),
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.push_config enable row level security;
alter table public.push_sent enable row level security;
revoke all on public.push_config, public.push_sent from public, anon, authenticated;
grant select, update on public.push_config to service_role;
grant select, insert, delete on public.push_sent to service_role;
-- The sender reads only what it needs for a message and can change none of it.
grant select (user_id, month, category, amount_cents, savings_paused) on public.monthly_finance_targets to service_role;
grant select (id, user_id, type, amount_cents, category, receipt_items, transfer_id, transaction_date) on public.transactions to service_role;
grant select (id, user_id, description, amount_cents, starts_on, due_day, period, active) on public.recurring_expenses to service_role;
grant select (id, user_id, recipient, amount_cents, due_on, direction, transaction_id) on public.repayments to service_role;
notify pgrst, 'reload schema';
commit;
