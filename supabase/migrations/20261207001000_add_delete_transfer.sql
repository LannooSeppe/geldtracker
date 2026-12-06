begin;

create function public.delete_transfer(p_transfer_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  owner_id uuid := auth.uid();
  deleted_count integer;
begin
  if owner_id is null or p_transfer_id is null then
    return false;
  end if;

  with locked_bookings as materialized (
    select id, account_id, type, amount_cents, transaction_date
    from public.transactions
    where transfer_id = p_transfer_id and user_id = owner_id
    order by id
    for update
  ), valid_pair as (
    select array_agg(id) as ids
    from locked_bookings
    having count(*) = 2
      and count(*) filter (where type = 'expense') = 1
      and count(*) filter (where type = 'income') = 1
      and count(distinct account_id) = 2
      and count(transaction_date) = 2
      and count(distinct transaction_date) = 1
      and count(amount_cents) = 2
      and min(amount_cents) > 0
      and min(amount_cents) = max(amount_cents)
  )
  delete from public.transactions as booking
  using valid_pair
  where booking.id = any(valid_pair.ids) and booking.user_id = owner_id;

  get diagnostics deleted_count = row_count;
  if deleted_count not in (0, 2) then
    raise exception 'Beide boekingen moeten samen worden verwijderd.';
  end if;

  return deleted_count = 2;
end;
$function$;

revoke all on function public.delete_transfer(uuid) from public, anon, authenticated;
grant execute on function public.delete_transfer(uuid) to authenticated;

commit;
