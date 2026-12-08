begin;

alter table public.transactions
  add column if not exists receipt_scanned boolean;

-- Existing rows have no recorded scan source. New rows default to manual entry.
alter table public.transactions
  alter column receipt_scanned set default false;

notify pgrst, 'reload schema';

commit;
