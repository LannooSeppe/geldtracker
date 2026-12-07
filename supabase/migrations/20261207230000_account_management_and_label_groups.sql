begin;

alter table public.accounts add column archived_at timestamptz;

create function public.ensure_tracker_savings()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.accounts (user_id, name, type, opening_balance_cents)
  select new.id, 'Spaarboekje', 'savings', 0
  where not exists (select 1 from public.accounts where user_id = new.id and type = 'savings');
  return new;
end;
$$;
revoke all on function public.ensure_tracker_savings() from public, anon, authenticated;

create trigger ensure_tracker_savings_after_signup
after insert on auth.users for each row execute function public.ensure_tracker_savings();

insert into public.accounts (user_id, name, type, opening_balance_cents)
select member.id, 'Spaarboekje', 'savings', 0
from auth.users as member
where not exists (select 1 from public.accounts where user_id = member.id and type = 'savings');

create function public.manage_tracker_account(p_id uuid, p_action text, p_balance bigint default null)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  account_row public.accounts%rowtype;
  booking_total bigint;
begin
  if owner_id is null or p_action is null or p_action not in ('archive', 'restore', 'balance') then
    return 'account-change-failed';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 7421));
  select * into account_row from public.accounts
    where id = p_id and user_id = owner_id for update;
  if not found then return 'account-change-failed'; end if;

  if p_action = 'restore' then
    update public.accounts set archived_at = null where id = p_id and user_id = owner_id;
    return 'account-restored';
  end if;
  if account_row.archived_at is not null then return 'account-change-failed'; end if;

  if p_action = 'archive' then
    if account_row.type = 'savings' and not exists (
      select 1 from public.accounts
      where user_id = owner_id and type = 'savings' and archived_at is null and id <> p_id
    ) then return 'account-last-savings'; end if;

    update public.accounts set archived_at = now() where id = p_id and user_id = owner_id;
    return 'account-archived';
  end if;

  if p_balance is null or p_balance not between -99999999999999 and 99999999999999 then
    return 'account-change-invalid';
  end if;
  select coalesce(sum(case when type = 'income' then amount_cents else -amount_cents end), 0)
    into booking_total from public.transactions where account_id = p_id and user_id = owner_id;
  update public.accounts set opening_balance_cents = p_balance - booking_total
    where id = p_id and user_id = owner_id;
  return 'account-balance-saved';
end;
$$;
revoke all on function public.manage_tracker_account(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.manage_tracker_account(uuid, text, bigint) to authenticated;

-- Preserve the transaction history even when an account is hidden.
revoke delete on public.accounts from public, anon, authenticated;

create function public.keep_active_tracker_savings()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.type = 'savings' and old.archived_at is null and
    (new.archived_at is not null or new.type is distinct from old.type) then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.user_id::text, 7421));
    if not exists (
      select 1 from public.accounts
      where user_id = old.user_id and type = 'savings' and archived_at is null and id <> old.id
    ) then raise exception 'Er moet minstens één spaarrekening actief blijven.'; end if;
  end if;
  return new;
end;
$$;
revoke all on function public.keep_active_tracker_savings() from public, anon, authenticated;

create trigger keep_active_tracker_savings
before update of archived_at, type on public.accounts
for each row execute function public.keep_active_tracker_savings();

create function public.check_booking_account_active()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.account_id is not distinct from old.account_id then return new; end if;
  end if;
  perform 1 from public.accounts where id = new.account_id
    and user_id = new.user_id and archived_at is null for share;
  if not found then raise exception 'Rekening is niet beschikbaar.'; end if;
  return new;
end;
$$;
revoke all on function public.check_booking_account_active() from public, anon, authenticated;

create trigger check_booking_account_active
before insert or update of account_id on public.transactions
for each row execute function public.check_booking_account_active();

alter table public.saved_labels
  add column parent_name text check (parent_name is null or (
    char_length(btrim(parent_name)) between 1 and 100 and lower(parent_name) <> lower(name)
  )),
  drop constraint if exists saved_labels_color_check,
  drop constraint if exists saved_labels_icon_check;

notify pgrst, 'reload schema';
commit;
