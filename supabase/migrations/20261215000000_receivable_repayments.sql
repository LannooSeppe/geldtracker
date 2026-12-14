begin;

alter table public.repayments
  add column direction text not null default 'to_pay'
    check (direction in ('to_pay', 'to_receive')),
  alter column due_on drop not null,
  add constraint repayments_outgoing_due_required
    check (direction = 'to_receive' or due_on is not null);

grant insert (direction) on public.repayments to authenticated;

create function public.book_repayment(p_id uuid, p_account_id uuid, p_paid_on date, p_category text, p_direction text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  item public.repayments%rowtype;
  booking_id uuid;
  booking_type public.transactions.type%type;
  booking_description text;
begin
  if owner_id is null or p_paid_on is null or p_paid_on < date '0001-01-01'
    or p_paid_on > (now() at time zone 'Europe/Brussels')::date
    or p_category is null or char_length(btrim(p_category)) not between 1 and 100
    or lower(btrim(p_category)) = 'gemengd' then
    return 'repayment-invalid';
  end if;

  select * into item from public.repayments
    where id = p_id and user_id = owner_id and direction = p_direction for update;
  if not found then return 'repayment-unavailable'; end if;
  if item.transaction_id is not null then return 'repayment-already-booked'; end if;

  perform 1 from public.accounts
    where id = p_account_id and user_id = owner_id and archived_at is null for share;
  if not found then return 'repayment-invalid'; end if;

  if item.direction = 'to_receive' then
    booking_type := 'income';
    booking_description := 'Ontvangen van ' || item.recipient;
  else
    booking_type := 'expense';
    booking_description := 'Terugbetaling aan ' || item.recipient;
  end if;

  insert into public.transactions (user_id, account_id, type, description, category, transaction_date, amount_cents)
  values (owner_id, p_account_id, booking_type,
    booking_description || case when item.description <> '' then ' · ' || item.description else '' end,
    btrim(p_category), p_paid_on, item.amount_cents)
  returning id into booking_id;

  update public.repayments set transaction_id = booking_id, booked_at = now()
    where id = p_id and user_id = owner_id;
  return 'repayment-booked';
end;
$$;

revoke all on function public.book_repayment(uuid, uuid, date, text, text) from public, anon, authenticated;
grant execute on function public.book_repayment(uuid, uuid, date, text, text) to authenticated;

create or replace function public.book_repayment(p_id uuid, p_account_id uuid, p_paid_on date, p_category text)
returns text
language sql
security invoker
set search_path = ''
as $$
  select public.book_repayment(p_id, p_account_id, p_paid_on, p_category, 'to_pay');
$$;

notify pgrst, 'reload schema';
commit;
