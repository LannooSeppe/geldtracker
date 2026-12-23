begin;
create index if not exists gt_date_page on public.transactions(user_id,transaction_date,created_at,id);
create index if not exists gt_transfer_pair on public.transactions(user_id,transfer_id) where transfer_id is not null;
create index if not exists gt_category on public.transactions(user_id,category);

-- Return only the dimensions needed for the existing monthly and lifetime calculations.
create or replace function public.tracker_rollup(p_day date,p_filters boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
 with bounds as (
 select date_trunc('month',p_day::timestamp)::date as first_day,
 (date_trunc('month',p_day::timestamp)+interval '1 month')::date as after_month
 ), totals as (
 select t.account_id,t.type,sum(t.amount_cents) as amount_cents,min(t.transaction_date) as transaction_date,
 t.transfer_id is not null as internal
 from public.transactions t cross join bounds b
 where not p_filters and t.user_id=(select auth.uid())
 group by t.account_id,t.type,(t.transfer_id is not null),(t.transaction_date<=p_day),
 (t.transaction_date>=b.first_day and t.transaction_date<b.after_month)
 )
 select jsonb_build_object(
 'totals',coalesce((select jsonb_agg(t) from totals t),'[]'),
 'labels',coalesce((select jsonb_agg(distinct category) from public.transactions
 where user_id=(select auth.uid()) and trim(category)<>''),'[]'),
 'items',coalesce((select jsonb_agg(distinct item->>'category')
 from public.transactions t cross join lateral jsonb_array_elements(
 case when jsonb_typeof(t.receipt_items::jsonb)='array' then t.receipt_items::jsonb else '[]'::jsonb end) item
 where p_filters and user_id=(select auth.uid()) and trim(item->>'category')<>''),'[]'));
$$;
revoke all on function public.tracker_rollup(date,boolean) from public,anon;
grant execute on function public.tracker_rollup(date,boolean) to authenticated;

-- Keep a delivery receipt even when the booking later moves to the trash.
create table if not exists public.tracker_deliveries(
 owner_id uuid references auth.users(id) on delete cascade, token uuid, booking uuid not null,
 primary key(owner_id,token));
alter table public.tracker_deliveries enable row level security;
revoke all on public.tracker_deliveries from public,anon,authenticated;

create or replace function public.tracker_deliver(p_owner uuid,p_token uuid,p_account uuid,p_day date,
 p_cents bigint,p_category text,p_description text,p_photo text)
returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); existing uuid; saved uuid;
begin
 if me is null or p_owner is distinct from me or p_token is null then raise exception 'invalid owner'; end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text||p_token::text,0));
 select booking into existing from public.tracker_deliveries where owner_id=me and token=p_token;
 if found then return existing; end if;
 if p_day is null or p_day<'0001-01-01' or p_day>'9999-12-31'
  or coalesce(p_cents,0) not between 1 and 99999999999999
  or coalesce(length(trim(p_category)),0) not between 1 and 100 or length(p_description)>200
  or (p_photo is not null and p_photo<>me::text||'/'||p_token::text||'.jpg')
 then raise exception 'invalid booking'; end if;
 perform id from public.accounts where user_id=me and id=p_account and archived_at is null for update;
 if not found then raise exception 'missing account'; end if;
 insert into public.transactions(user_id,account_id,type,amount_cents,category,description,transaction_date,receipt_path)
 values(me,p_account,'expense',p_cents,trim(p_category),coalesce(nullif(trim(p_description),''),trim(p_category)),p_day,p_photo)
 returning id into saved;
 insert into public.tracker_deliveries values(me,p_token,saved);
 return saved;
end $$;
revoke all on function public.tracker_deliver(uuid,uuid,uuid,date,bigint,text,text,text) from public,anon;
grant execute on function public.tracker_deliver(uuid,uuid,uuid,date,bigint,text,text,text) to authenticated;
commit;
