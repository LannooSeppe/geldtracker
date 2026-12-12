begin;

alter table public.monthly_finance_targets
  alter column amount_cents set default 50000,
  add column savings_paused boolean not null default false,
  add constraint monthly_finance_targets_only_pause_savings
    check (not savings_paused or category = '');

notify pgrst, 'reload schema';
commit;
