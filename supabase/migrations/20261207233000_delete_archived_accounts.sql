begin;

create function public.delete_archived_tracker_account(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  archived timestamptz;
begin
  if owner_id is null or p_id is null then return 'account-change-failed'; end if;

  select archived_at into archived from public.accounts
    where id = p_id and user_id = owner_id for update;
  if not found or archived is null then return 'account-change-failed'; end if;

  if exists (select 1 from public.transactions where account_id = p_id) then
    return 'account-delete-has-history';
  end if;

  delete from public.accounts
    where id = p_id and user_id = owner_id and archived_at is not null;
  return 'account-deleted';
exception
  when foreign_key_violation then return 'account-delete-has-history';
end;
$$;

revoke all on function public.delete_archived_tracker_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_archived_tracker_account(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
