begin;
-- Fixed costs can now repeat every week, month or year. Existing costs stay monthly.
alter table public.recurring_expenses
  add column if not exists period text not null default 'month' check (period in ('week', 'month', 'year'));

-- Weekly bookings use their own payment date here, so several fit in one month.
-- Monthly and yearly bookings keep using the first day of the month.
alter table public.transactions drop constraint if exists transactions_recurring_expense_month_check;
alter table public.transactions add constraint transactions_recurring_expense_month_check
  check ((recurring_expense_id is null) = (recurring_expense_month is null));

create or replace function public.book_due_recurring_expenses()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  today date := (now() at time zone 'Europe/Brussels')::date;
  current_month date := date_trunc('month', today::timestamp)::date;
  checking_id uuid;
  expense public.recurring_expenses%rowtype;
  slot date;
  payment_date date;
  handled_through date;
begin
  if owner_id is null then return; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 7421));
  select account.id into checking_id
  from public.accounts as account
  where account.user_id = owner_id and account.type = 'checking' and account.archived_at is null
  order by account.created_at, account.id
  limit 1 for share;
  if not found then return; end if;

  for expense in
    select * from public.recurring_expenses
    where user_id = owner_id and active and starts_on <= current_month
      and auto_booked_through < case when period = 'week' then today else current_month end
    order by id for update
  loop
    handled_through := expense.auto_booked_through;
    if expense.period = 'week' then
      slot := expense.starts_on + (expense.due_day - 1);
      if slot <= handled_through then
        slot := slot + ((handled_through - slot) / 7 + 1) * 7;
      end if;
    else
      slot := greatest(expense.starts_on, (handled_through + interval '1 month')::date);
    end if;

    while slot <= today loop
      payment_date := case when expense.period = 'week' then slot
        else least(slot + (expense.due_day - 1), (slot + interval '1 month' - interval '1 day')::date) end;

      if expense.period <> 'year' or extract(month from slot) = extract(month from expense.starts_on) then
        exit when payment_date > today;
        insert into public.transactions (
          user_id, account_id, type, description, category, amount_cents, transaction_date,
          recurring_expense_id, recurring_expense_month
        ) values (
          owner_id, checking_id, 'expense', expense.description, expense.category, expense.amount_cents, payment_date,
          expense.id, slot
        ) on conflict (user_id, recurring_expense_month, recurring_expense_id)
          where recurring_expense_id is not null do nothing;
      end if;

      handled_through := slot;
      slot := case when expense.period = 'week' then slot + 7 else (slot + interval '1 month')::date end;
    end loop;

    if handled_through > expense.auto_booked_through then
      update public.recurring_expenses set auto_booked_through = handled_through
      where id = expense.id and user_id = owner_id;
    end if;
  end loop;
end;
$$;

revoke all on function public.book_due_recurring_expenses() from public, anon, authenticated;
grant execute on function public.book_due_recurring_expenses() to authenticated;

notify pgrst, 'reload schema';
commit;
