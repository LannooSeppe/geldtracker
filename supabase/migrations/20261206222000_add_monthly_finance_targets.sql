begin;

create table public.monthly_finance_targets (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  -- An empty category identifies the monthly savings goal.
  category text not null check (category = btrim(category)),
  amount_cents bigint not null check (amount_cents between 1 and 99999999999999),
  primary key (user_id, month, category)
);

alter table public.monthly_finance_targets enable row level security;

revoke all on table public.monthly_finance_targets from anon, authenticated;
grant select, insert, update, delete on table public.monthly_finance_targets to authenticated;

create policy "Read own monthly finance targets"
on public.monthly_finance_targets for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Insert own monthly finance targets"
on public.monthly_finance_targets for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Update own monthly finance targets"
on public.monthly_finance_targets for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Delete own monthly finance targets"
on public.monthly_finance_targets for delete to authenticated
using ((select auth.uid()) = user_id);

commit;
