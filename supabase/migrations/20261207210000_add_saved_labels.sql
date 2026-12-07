begin;

create table public.saved_labels (
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 100 and lower(name) <> 'gemengd'),
  active boolean not null default true,
  primary key (user_id, name)
);

alter table public.saved_labels enable row level security;

revoke all on public.saved_labels from public, anon, authenticated;
grant select, insert, update on public.saved_labels to authenticated;

create policy "Read own saved labels" on public.saved_labels
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own saved labels" on public.saved_labels
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own saved labels" on public.saved_labels
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into public.saved_labels (user_id, name)
select user_id, btrim(label)
from (
  select user_id, category as label from public.transactions where transfer_id is null
  union all
  select booking.user_id, item ->> 'category'
  from public.transactions booking
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(booking.receipt_items) = 'array'
      then booking.receipt_items else '[]'::jsonb end
  ) as items(item)
  where booking.transfer_id is null and jsonb_typeof(item -> 'category') = 'string'
) as historical
where char_length(btrim(label)) between 1 and 100
  and lower(btrim(label)) <> 'gemengd'
on conflict do nothing;

commit;
