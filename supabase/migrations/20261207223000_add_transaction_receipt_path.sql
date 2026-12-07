begin;

alter table public.transactions add column if not exists receipt_path text;

notify pgrst, 'reload schema';

commit;
