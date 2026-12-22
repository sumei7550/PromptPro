-- Sandbox only: bfkvcdnijsikswhrwbbs. Never apply to products-prod.
-- Finalize permissions against ../permissions_before_003_2026-12-16.csv.
-- The four RPC path repairs and application ACLs are already present.

begin;

do $$
declare
  table_count integer;
  function_count integer;
begin
  if to_regnamespace('tab_copier') is null or to_regnamespace('promptpro') is null then
    raise exception 'EXPECTED_PRODUCT_SCHEMAS_MISSING';
  end if;

  select count(*) into table_count
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('tab_copier', 'promptpro') and c.relkind = 'r';
  if table_count <> 13 then raise exception 'EXPECTED_13_PRODUCT_TABLES_FOUND_%', table_count; end if;

  select count(*) into function_count
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'tab_copier' and p.prokind = 'f';
  if function_count <> 19 then raise exception 'EXPECTED_19_TAB_COPIER_FUNCTIONS_FOUND_%', function_count; end if;

  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('tab_copier', 'promptpro') and c.relkind = 'r'
      and not c.relrowsecurity
  ) then raise exception 'PRODUCT_TABLE_WITH_RLS_DISABLED'; end if;

  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'tab_copier' and p.prokind = 'f'
      and (not p.prosecdef or p.proowner <> 'postgres'::regrole
        or coalesce(array_to_string(p.proconfig, ','), '') <> 'search_path=tab_copier, pg_temp'
        or p.prosrc ilike '%public.%')
  ) then raise exception 'TAB_COPIER_FUNCTION_SECURITY_OR_PATH_MISMATCH'; end if;

  if exists (
    select 1 from pg_namespace n
    where n.nspname in ('tab_copier', 'promptpro')
      and (not has_schema_privilege('service_role', n.oid, 'USAGE')
        or has_schema_privilege('anon', n.oid, 'USAGE')
        or has_schema_privilege('authenticated', n.oid, 'USAGE'))
  ) then raise exception 'PRODUCT_SCHEMA_USAGE_MISMATCH'; end if;

  if exists (
    select 1 from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
    where n.nspname in ('tab_copier', 'promptpro')
  ) then raise exception 'PRODUCT_SCHEMA_DEFAULT_ACL_CHANGED'; end if;

  if (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('tab_copier', 'promptpro') and c.relkind = 'S') <> 1
     or to_regclass('tab_copier.recovery_email_attempts_id_seq') is null then
    raise exception 'EXPECTED_PRODUCT_SEQUENCE_MISSING';
  end if;
end
$$;

-- The only remaining permission difference in the saved snapshot.
-- SECURITY DEFINER functions owned by postgres retain internal access.
revoke all privileges on sequence tab_copier.recovery_email_attempts_id_seq
  from public, anon, authenticated, service_role;

do $$
begin
  if has_sequence_privilege('anon', 'tab_copier.recovery_email_attempts_id_seq', 'USAGE')
     or has_sequence_privilege('authenticated', 'tab_copier.recovery_email_attempts_id_seq', 'USAGE')
     or has_sequence_privilege('service_role', 'tab_copier.recovery_email_attempts_id_seq', 'USAGE') then
    raise exception 'PRODUCT_SEQUENCE_STILL_EXPOSED';
  end if;
end
$$;

commit;
