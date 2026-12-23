begin;
create table if not exists public.tracker_plans (
 user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
 payday int not null default 1 check(payday between 1 and 31),
 salary text not null default '' check(length(salary)<=100)
);
create table if not exists public.tracker_pots (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 name text not null check(length(trim(name)) between 1 and 60),
 goal bigint not null check(goal between 1 and 99999999999999),
 allocated bigint not null check(allocated between 0 and 99999999999999)
);
create table if not exists public.tracker_rules (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 pattern text not null check(length(trim(pattern)) between 2 and 100), category text not null check(length(trim(category)) between 1 and 100),
 unique(user_id,pattern)
);
do $$ declare t text;
begin
 foreach t in array array['tracker_plans','tracker_pots','tracker_rules'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists own_plan on public.%I',t);
  execute format('create policy own_plan on public.%I for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid())',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;

create table if not exists public.tracker_history (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp(), kind text not null, title text not null,
 bookings jsonb not null, matches jsonb not null
);
create table if not exists public.tracker_shares (
 booking uuid primary key references public.transactions(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 own_cents bigint not null, repayment_ids uuid[] not null
);
alter table public.tracker_history enable row level security;
alter table public.tracker_shares enable row level security;
revoke all on public.tracker_history,public.tracker_shares from public,anon,authenticated;
grant select on public.tracker_history,public.tracker_shares to authenticated;
drop policy if exists own_history on public.tracker_history;
create policy own_history on public.tracker_history for select to authenticated using (user_id=auth.uid());
drop policy if exists own_shares on public.tracker_shares;
create policy own_shares on public.tracker_shares for select to authenticated using (user_id=auth.uid());

create or replace function public.tracker_check_split() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (old.amount_cents,old.type) is distinct from (new.amount_cents,new.type)
 and exists(select from public.tracker_shares where booking=old.id)
 then raise exception 'linked'; end if;
 return new;
end $$;
revoke all on function public.tracker_check_split() from public,anon,authenticated;
drop trigger if exists tracker_check_split on public.transactions;
create trigger tracker_check_split before update of amount_cents,type on public.transactions
 for each row execute function public.tracker_check_split();

-- One locked operation for every selected group. Backups cannot be supplied by clients.
create or replace function public.tracker_batch(p_ids uuid[],p_action text,p_value text)
returns int language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); ids uuid[]; books jsonb; links jsonb; row_count int;
 item public.transactions%rowtype; names text[]; person text; part bigint; rid uuid; rids uuid[]:='{}';
begin
 if me is null or coalesce(cardinality(p_ids),0) not between 1 and 300 then raise exception 'invalid'; end if;
 perform id from public.accounts where user_id=me order by id for update;
 select array_agg(id) into ids from public.transactions where user_id=me and id=any(p_ids);
 if cardinality(ids) is distinct from cardinality(p_ids) then raise exception 'missing'; end if;
 if p_action='trash' then
   select array_agg(id) into ids from public.transactions where user_id=me and
     (id=any(p_ids) or transfer_id in (select transfer_id from public.transactions where user_id=me and id=any(p_ids)));
 end if;
 perform id from public.transactions where user_id=me and id=any(ids) order by id for update;
 get diagnostics row_count=row_count;
 if row_count<>cardinality(ids) then raise exception 'missing'; end if;
 if p_action='label' and length(trim(p_value)) between 1 and 100 and lower(trim(p_value))<>'gemengd' then
   update public.transactions set category=trim(p_value) where user_id=me and id=any(ids) and transfer_id is null;
   get diagnostics row_count=row_count;
   if row_count<>cardinality(ids) then raise exception 'transfer'; end if;
 elsif p_action='trash' then
   if exists(select 1 from public.repayments where user_id=me and transaction_id=any(ids))
    or exists(select 1 from public.tracker_shares where user_id=me and booking=any(ids)) then raise exception 'linked'; end if;
   select jsonb_agg(to_jsonb(t) order by id) into books from public.transactions t where user_id=me and id=any(ids);
   select coalesce(jsonb_agg(to_jsonb(m)),'[]') into links from public.bank_matches m where owner_id=me and booking=any(ids);
   insert into public.tracker_history(user_id,kind,title,bookings,matches)
    values(me,'trash',case when cardinality(p_ids)=1 then books->0->>'description' else cardinality(p_ids)||' geselecteerde transacties' end,books,links);
   delete from public.transactions where user_id=me and id=any(ids);
 elsif p_action='unshare' and cardinality(ids)=1 then
   select repayment_ids into rids from public.tracker_shares where booking=ids[1] and user_id=me for update;
   if not found then raise exception 'missing'; end if;
   perform id from public.repayments where user_id=me and id=any(rids) order by id for update;
   if exists(select from public.repayments where user_id=me and id=any(rids) and transaction_id is not null)
   then raise exception 'linked'; end if;
   delete from public.repayments where user_id=me and id=any(rids) and transaction_id is null;
   delete from public.tracker_shares where user_id=me and booking=ids[1];
 elsif p_action='split' and cardinality(ids)=1 then
   select * into item from public.transactions where user_id=me and id=ids[1] and type='expense' and transfer_id is null;
   if not found or exists(select 1 from public.repayments where user_id=me and transaction_id=item.id) then raise exception 'invalid'; end if;
   names:=string_to_array(p_value,',');
   if coalesce(cardinality(names),0) not between 1 and 30 or
      (select count(distinct lower(trim(n))) from unnest(names) n)<>cardinality(names) then raise exception 'names'; end if;
   part:=item.amount_cents/(cardinality(names)+1);
   if part<1 then raise exception 'amount'; end if;
   foreach person in array names loop
     insert into public.repayments(user_id,recipient,description,amount_cents,direction,due_on)
       values(me,trim(person),left(item.description,200),part,'to_receive',null) returning id into rid;
     rids:=array_append(rids,rid);
   end loop;
   insert into public.tracker_shares values(item.id,me,item.amount_cents-part*cardinality(names),rids);
 else raise exception 'invalid'; end if;
 return cardinality(ids);
end $$;

create or replace function public.tracker_recover(p_id uuid,p_kind text)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); h public.tracker_history%rowtype; ids uuid[]; mids uuid[]; current_rows jsonb;
begin
 if me is null then raise exception 'invalid'; end if;
 perform id from public.accounts where user_id=me order by id for update;
 select * into h from public.tracker_history where user_id=me and id=p_id and kind=p_kind for update;
 if not found then raise exception 'missing'; end if;
 select coalesce(array_agg((v->>'id')::uuid),'{}') into ids from jsonb_array_elements(h.bookings) v;
 select coalesce(array_agg((v->>'booking')::uuid),'{}') into mids from jsonb_array_elements(h.matches) v;
 if h.kind='trash' then
   if exists(select 1 from jsonb_array_elements(h.bookings) v where not exists(
      select 1 from public.accounts where user_id=me and id=(v->>'account_id')::uuid and archived_at is null))
    then raise exception 'account'; end if;
   insert into public.transactions select * from jsonb_populate_recordset(null::public.transactions,h.bookings);
   insert into public.bank_matches select * from jsonb_populate_recordset(null::public.bank_matches,h.matches);
 elsif h.kind='import' then
   perform id from public.transactions where user_id=me and (id=any(ids) or id=any(mids)) order by id for update;
   select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') into current_rows from public.transactions t where user_id=me and id=any(ids);
   if current_rows<>h.bookings or exists(select 1 from public.repayments where user_id=me and transaction_id=any(ids))
     or exists(select 1 from public.tracker_shares where user_id=me and booking=any(ids)) then raise exception 'changed'; end if;
   select coalesce(jsonb_agg(to_jsonb(m) order by booking),'[]') into current_rows from public.bank_matches m
     where owner_id=me and (booking=any(mids) or booking=any(ids));
   if current_rows<>h.matches then raise exception 'changed'; end if;
   delete from public.bank_matches where owner_id=me and booking=any(mids);
   delete from public.transactions where user_id=me and id=any(ids);
   if cardinality(ids)>0 then
    insert into public.tracker_history(user_id,kind,title,bookings,matches)
      values(me,'trash','Teruggedraaide import',h.bookings,
       (select coalesce(jsonb_agg(v),'[]') from jsonb_array_elements(h.matches) v where (v->>'booking')::uuid=any(ids)));
   end if;
 else raise exception 'invalid'; end if;
 delete from public.tracker_history where id=p_id and user_id=me;
 return true;
end $$;
create or replace function public.tracker_import(p_account uuid,p_version text,p_rows jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  added uuid[] := '{}';
  matched uuid[] := '{}';
  opposite uuid;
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
        values(me,other,kind,abs(amount),d,'Interne overschrijving','Overschrijving',pair) returning id into opposite;
      added:=array_append(added,opposite);
    else
      if coalesce(length(label),0) not between 1 and 100 then raise exception 'invalid label'; end if;
      insert into public.transactions(user_id,account_id,type,amount_cents,transaction_date,description,category)
        values(me,p_account,kind,abs(amount),d,title,label) returning id into booked;
    end if;
    if r->>'link' is null then added:=array_append(added,booked); end if;
    matched:=array_append(matched,booked);
    insert into public.bank_matches(booking,owner_id,account_id,bank_name,reference_hash)
      values(booked,me,p_account,alias_name,ref);
  end loop;
  insert into public.tracker_history(user_id,kind,title,bookings,matches)
    values(me,'import',jsonb_array_length(p_rows)||' regels · '||(select name from public.accounts where id=p_account and user_id=me),
      (select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.transactions t where user_id=me and id=any(added)),
      (select jsonb_agg(to_jsonb(m) order by booking) from public.bank_matches m where owner_id=me and booking=any(matched)));
  return jsonb_array_length(p_rows);
end $$;
revoke all on function public.tracker_batch(uuid[],text,text),public.tracker_recover(uuid,text),public.tracker_import(uuid,text,jsonb) from public,anon;
grant execute on function public.tracker_batch(uuid[],text,text),public.tracker_recover(uuid,text),public.tracker_import(uuid,text,jsonb) to authenticated;
commit;
