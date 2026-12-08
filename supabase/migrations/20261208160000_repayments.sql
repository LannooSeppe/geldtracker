begin;

create table public.repayments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recipient text not null check (char_length(btrim(recipient)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 200),
  amount_cents bigint not null check (amount_cents between 1 and 99999999999999),
  due_on date not null check (due_on between date '0001-01-01' and date '9999-12-31'),
  transaction_id uuid unique references public.transactions (id) on delete set null,
  booked_at timestamptz
);

create index repayments_open_by_due
  on public.repayments (user_id, due_on, id) where transaction_id is null;
create index repayments_booked
  on public.repayments (user_id, booked_at desc) where transaction_id is not null;

alter table public.repayments enable row level security;
revoke all on public.repayments from public, anon, authenticated;
grant select, delete on public.repayments to authenticated;
grant insert (user_id, recipient, description, amount_cents, due_on) on public.repayments to authenticated;
grant update (recipient, description, amount_cents, due_on) on public.repayments to authenticated;

create policy "Read own repayments" on public.repayments
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own repayments" on public.repayments
  for insert to authenticated with check ((select auth.uid()) = user_id and transaction_id is null);
create policy "Edit own open repayments" on public.repayments
  for update to authenticated using ((select auth.uid()) = user_id and transaction_id is null)
  with check ((select auth.uid()) = user_id and transaction_id is null);
create policy "Remove own open repayments" on public.repayments
  for delete to authenticated using ((select auth.uid()) = user_id and transaction_id is null);

create function public.book_repayment(p_id uuid, p_account_id uuid, p_paid_on date, p_category text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  item public.repayments%rowtype;
  booking_id uuid;
begin
  if owner_id is null or p_paid_on is null or p_paid_on < date '0001-01-01'
    or p_paid_on > (now() at time zone 'Europe/Brussels')::date
    or p_category is null or char_length(btrim(p_category)) not between 1 and 100
    or lower(btrim(p_category)) = 'gemengd' then
    return 'repayment-invalid';
  end if;

  select * into item from public.repayments
    where id = p_id and user_id = owner_id for update;
  if not found then return 'repayment-unavailable'; end if;
  if item.transaction_id is not null then return 'repayment-already-booked'; end if;

  perform 1 from public.accounts
    where id = p_account_id and user_id = owner_id and archived_at is null for share;
  if not found then return 'repayment-invalid'; end if;

  insert into public.transactions (user_id, account_id, type, description, category, transaction_date, amount_cents)
  values (owner_id, p_account_id, 'expense',
    'Terugbetaling aan ' || item.recipient ||
      case when item.description <> '' then ' · ' || item.description else '' end,
    btrim(p_category), p_paid_on, item.amount_cents)
  returning id into booking_id;

  update public.repayments set transaction_id = booking_id, booked_at = now()
    where id = p_id and user_id = owner_id;
  return 'repayment-booked';
end;
$$;

revoke all on function public.book_repayment(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function public.book_repayment(uuid, uuid, date, text) to authenticated;

notify pgrst, 'reload schema';
commit;
