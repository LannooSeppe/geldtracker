begin;

create or replace function public.rename_tracker_account(p_id uuid, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  new_name text := btrim(p_name);
begin
  if owner_id is null or new_name is null or char_length(new_name) not between 1 and 80
    or new_name ~ '[[:cntrl:]]' then
    return 'account-name-invalid';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 7421));
  if exists (
    select 1 from public.accounts
    where user_id = owner_id and id <> p_id and archived_at is null
      and lower(btrim(name)) = lower(new_name)
  ) then return 'account-name-taken'; end if;

  update public.accounts set name = new_name
  where id = p_id and user_id = owner_id and archived_at is null;
  if not found then return 'account-change-failed'; end if;
  return 'account-renamed';
exception when unique_violation then
  return 'account-name-taken';
end;
$$;

revoke all on function public.rename_tracker_account(uuid, text) from public, anon, authenticated;
grant execute on function public.rename_tracker_account(uuid, text) to authenticated;
notify pgrst, 'reload schema';
commit;
