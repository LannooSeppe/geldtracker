begin;

alter table public.recurring_expenses
  add constraint recurring_expenses_user_id_id_key unique (user_id, id);

alter table public.transactions
  add column recurring_expense_id uuid,
  add column recurring_expense_month date,
  add constraint transactions_recurring_expense_owner_fkey
    foreign key (user_id, recurring_expense_id)
    references public.recurring_expenses (user_id, id)
    deferrable initially deferred,
  add constraint transactions_recurring_expense_month_check
    check (
      (recurring_expense_id is null and recurring_expense_month is null)
      or (
        recurring_expense_id is not null and recurring_expense_month is not null
        and extract(day from recurring_expense_month) = 1
      )
    );

create unique index transactions_recurring_expense_month_unique
  on public.transactions (user_id, recurring_expense_month, recurring_expense_id)
  where recurring_expense_id is not null;

notify pgrst, 'reload schema';

commit;
