begin;

create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  description text not null check (char_length(btrim(description)) between 1 and 200),
  amount_cents bigint not null check (amount_cents between 1 and 99999999999999),
  starts_on date not null check (extract(day from starts_on) = 1),
  due_day smallint not null check (due_day between 1 and 31),
  active boolean not null default true
);

create index recurring_expenses_user_id_idx on public.recurring_expenses (user_id);
alter table public.recurring_expenses enable row level security;

revoke all on public.recurring_expenses from anon, authenticated;
grant select, insert, update on public.recurring_expenses to authenticated;

create policy "Read own recurring expenses"
on public.recurring_expenses for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Create own recurring expenses"
on public.recurring_expenses for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Update own recurring expenses"
on public.recurring_expenses for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

commit;
