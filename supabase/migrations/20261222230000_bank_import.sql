begin;
-- Only the two authenticated functions below can write reconciliation metadata.
create table if not exists public.bank_matches (
  booking uuid primary key references public.transactions(id) on delete cascade,
  owner_id uuid not null,
  account_id uuid not null,
  bank_name text not null,
  reference_hash text,
  unique (owner_id, account_id, reference_hash)
);
alter table public.bank_matches enable row level security;
revoke all on public.bank_matches from public, anon, authenticated;

create or replace function public.bank_import_state(p_account uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  opening bigint;
  ledger jsonb;
  balance bigint;
begin
  select opening_balance_cents into opening from public.accounts
    where user_id=me and id=p_account and archived_at is null;
  if not found or me is null then raise exception 'account'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',t.id,'date',t.transaction_date,'description',t.description,'merchant',t.merchant,
    'category',t.category,'cents',case when t.type='income' then t.amount_cents else -t.amount_cents end,
    'transfer',t.transfer_id is not null,'fixed',t.recurring_expense_id is not null,
    'receipt',t.receipt_path is not null or t.receipt_scanned is true or
      coalesce(to_jsonb(t.receipt_items),'[]'::jsonb) not in ('[]'::jsonb,'null'::jsonb),
    'alias',m.bank_name,'ref',m.reference_hash
  ) order by t.transaction_date desc,t.id),'[]'::jsonb),
  coalesce(sum(case when t.type='income' then t.amount_cents else -t.amount_cents end),0)
  into ledger,balance
  from public.transactions t left join public.bank_matches m
    on m.booking=t.id and m.owner_id=me and m.account_id=p_account
  where t.user_id=me and t.account_id=p_account;
  return jsonb_build_object('balance',opening+balance,'history',ledger,
    'version',md5(p_account::text || opening::text || ledger::text));
end $$;

create or replace function public.bank_import_confirm(p_account uuid,p_version text,p_rows jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r jsonb;
  other uuid;
  booked uuid;
  pair uuid;
  amount int;
  d date;
  kind public.transactions.type%type;
  title text;
  label text;
  ref text;
  alias_name text;
begin
  if me is null or jsonb_typeof(p_rows) is distinct from 'array'
    or jsonb_array_length(p_rows) not between 1 and 150 then raise exception 'invalid'; end if;
  -- Serialize imports on both sides of transfers, including retries in another tab.
  perform id from public.accounts where user_id=me and archived_at is null order by id for update;
  if (public.bank_import_state(p_account)->>'version') is distinct from p_version then
    raise exception 'stale_import';
  end if;
  for r in select value from jsonb_array_elements(p_rows) loop
    amount := (r->>'cents')::int;
    d := (r->>'date')::date;
    title := trim(r->>'description');
    label := trim(r->>'category');
    alias_name := trim(r->>'alias');
    ref := nullif(r->>'ref','');
    other := (r->>'other')::uuid;
    booked := (r->>'link')::uuid;
    if amount is null or amount=0 or d is null or not isfinite(d) or d<date '0001-01-01'
      or d>(now() at time zone 'Europe/Brussels')::date
      or coalesce(length(title),0) not between 1 and 180
      or coalesce(length(alias_name),0) not between 1 and 180
      or (ref is not null and ref !~ '^[a-f0-9]{64}$') then raise exception 'invalid row'; end if;
    if amount>0 then kind:='income'; else kind:='expense'; end if;
    if booked is not null then
      perform id from public.transactions where id=booked and user_id=me and account_id=p_account
        and type=kind and amount_cents=abs(amount) and abs(transaction_date-d)<=3 for update;
      if not found or other is not null then raise exception 'invalid link'; end if;
    elsif other is not null then
      if other=p_account or not exists(select 1 from public.accounts
        where id=other and user_id=me and archived_at is null) then raise exception 'invalid transfer'; end if;
      pair := gen_random_uuid();
      insert into public.transactions(user_id,account_id,type,amount_cents,transaction_date,description,category,transfer_id)
        values(me,p_account,kind,abs(amount),d,'Interne overschrijving','Overschrijving',pair) returning id into booked;
      if amount>0 then kind:='expense'; else kind:='income'; end if;
      insert into public.transactions(user_id,account_id,type,amount_cents,transaction_date,description,category,transfer_id)
        values(me,other,kind,abs(amount),d,'Interne overschrijving','Overschrijving',pair);
    else
      if coalesce(length(label),0) not between 1 and 100 then raise exception 'invalid label'; end if;
      insert into public.transactions(user_id,account_id,type,amount_cents,transaction_date,description,category)
        values(me,p_account,kind,abs(amount),d,title,label) returning id into booked;
    end if;
    insert into public.bank_matches(booking,owner_id,account_id,bank_name,reference_hash)
      values(booked,me,p_account,alias_name,ref);
  end loop;
  return jsonb_array_length(p_rows);
end $$;
revoke all on function public.bank_import_state(uuid), public.bank_import_confirm(uuid,text,jsonb) from public, anon;
grant execute on function public.bank_import_state(uuid), public.bank_import_confirm(uuid,text,jsonb) to authenticated;
commit;
