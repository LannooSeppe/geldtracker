begin;

alter table public.recurring_expenses
  add column if not exists category text not null default 'Vaste kosten'
    check (char_length(btrim(category)) between 1 and 100 and lower(btrim(category)) <> 'gemengd');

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
  booking_month date;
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
    where user_id = owner_id and active and starts_on <= current_month and auto_booked_through < current_month
    order by id for update
  loop
    booking_month := greatest(expense.starts_on, (expense.auto_booked_through + interval '1 month')::date);
    handled_through := expense.auto_booked_through;
    while booking_month <= current_month loop
      payment_date := least(booking_month + (expense.due_day - 1),
        (booking_month + interval '1 month' - interval '1 day')::date);
      exit when payment_date > today;

      insert into public.transactions (
        user_id, account_id, type, description, category, amount_cents, transaction_date,
        recurring_expense_id, recurring_expense_month
      ) values (
        owner_id, checking_id, 'expense', expense.description, expense.category, expense.amount_cents, payment_date,
        expense.id, booking_month
      ) on conflict (user_id, recurring_expense_month, recurring_expense_id)
        where recurring_expense_id is not null do nothing;

      handled_through := booking_month;
      booking_month := (booking_month + interval '1 month')::date;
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
