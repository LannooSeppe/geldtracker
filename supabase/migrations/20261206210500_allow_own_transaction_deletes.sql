begin;

alter table public.transactions enable row level security;

grant delete on table public.transactions to authenticated;

create policy "Geldtracker delete own non-transfer transactions"
on public.transactions
for delete
to authenticated
using ((select auth.uid()) = user_id and transfer_id is null);

commit;
