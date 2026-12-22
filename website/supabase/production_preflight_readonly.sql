-- Review only. Confirm the dashboard or connection target is products-prod
-- (vkdvzyfefnbgqjzqpzvp) separately; current_database() does not identify a project.
-- Export every result row. This script reads catalog metadata, not business rows.
begin transaction read only;

with product_tables(name) as (
  select unnest(array[
    'purchase_sessions', 'orders', 'licenses', 'activations', 'payment_events',
    'rate_buckets', 'trial_payers', 'recovery_sessions', 'recovery_tokens',
    'paypal_transaction_aliases', 'trial_purchase_emails', 'recovery_email_attempts',
    'feedback_submissions'
  ])
), product_functions(name) as (
  select unnest(array[
    'consume_rate', 'exchange_checkout', 'reserve_order', 'record_capture',
    'activate_purchase', 'refresh_activation', 'revoke_order', 'issue_recovery',
    'confirm_recovery', 'redeem_recovery', 'resume_checkout', 'record_transaction_alias',
    'reserve_checkout_order', 'claim_checkout_capture', 'close_checkout_order',
    'claim_trial_purchase_email', 'reserve_recovery_email'
  ])
), relations as (
  select c.*, n.nspname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r','p','S','v','m','f')
    and (
      n.nspname in ('tab_copier', 'promptpro')
      or (n.nspname = 'public' and (
        c.relname in (select name from product_tables)
        or (c.relkind = 'S' and (
          c.relname = 'recovery_email_attempts_id_seq'
          or exists (
            select 1 from pg_depend d join pg_class t on t.oid = d.refobjid
            where d.classid = 'pg_class'::regclass and d.objid = c.oid
              and d.refclassid = 'pg_class'::regclass and d.deptype in ('a','i')
              and t.relnamespace = n.oid and t.relname in (select name from product_tables)
          )
        ))
      ))
    )
), report as (
  select 'project_context' as section, 'connection'::text as object_name,
    jsonb_build_object('database', current_database(), 'role', current_user,
      'server_version', current_setting('server_version'),
      'captured_at', transaction_timestamp(),
      'migration_history_table', to_regclass('supabase_migrations.schema_migrations')::text) as details
  union all
  select 'schema', n.nspname::text, jsonb_build_object('owner', pg_get_userbyid(n.nspowner),
    'acl', n.nspacl, 'effective_usage', (
      select jsonb_object_agg(role, has_schema_privilege(role, n.oid, 'USAGE'))
      from unnest(array['anon','authenticated','service_role']) as roles(role)))
  from pg_namespace n where n.nspname in ('public','promptpro','tab_copier')
  union all
  select 'relation', format('%I.%I', r.nspname, r.relname),
    jsonb_build_object('kind', r.relkind, 'owner', pg_get_userbyid(r.relowner),
      'acl', r.relacl, 'rls_enabled', r.relrowsecurity, 'rls_forced', r.relforcerowsecurity,
      'effective_privileges', (
        select jsonb_object_agg(role, case when r.relkind = 'S' then
          jsonb_build_object('usage', has_sequence_privilege(role,r.oid,'USAGE'),
            'select', has_sequence_privilege(role,r.oid,'SELECT'),
            'update', has_sequence_privilege(role,r.oid,'UPDATE'))
        else (
          select jsonb_object_agg(privilege, has_table_privilege(role, r.oid, privilege))
          from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) as privileges(privilege)
        ) end)
        from unnest(array['anon','authenticated','service_role']) as roles(role)
      ))
  from relations r
  union all
  select 'column_acl', format('%I.%I.%I', r.nspname, r.relname, a.attname),
    jsonb_build_object('acl', a.attacl)
  from relations r join pg_attribute a on a.attrelid = r.oid
  where a.attnum > 0 and not a.attisdropped and a.attacl is not null
  union all
  select 'policy', format('%I.%I.%I', p.schemaname, p.tablename, p.policyname), to_jsonb(p)
  from pg_policies p join relations r on p.schemaname = r.nspname and p.tablename = r.relname
  union all
  select 'function', format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)),
    jsonb_build_object('owner', pg_get_userbyid(p.proowner), 'acl', p.proacl,
      'security_definer', p.prosecdef, 'settings', p.proconfig,
      'definition', pg_get_functiondef(p.oid), 'effective_execute', (
        select jsonb_object_agg(role, has_function_privilege(role, p.oid, 'EXECUTE'))
        from unnest(array['anon','authenticated','service_role']) as roles(role)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prokind = 'f' and (n.nspname in ('tab_copier','promptpro')
    or (n.nspname = 'public' and p.proname in (select name from product_functions)))
  union all
  select 'default_acl',
    format('%s / %s / %s', pg_get_userbyid(d.defaclrole), coalesce(n.nspname,'<global>'), d.defaclobjtype),
    jsonb_build_object('acl', d.defaclacl)
  from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace
  where d.defaclnamespace = 0 or n.nspname in ('public','promptpro','tab_copier')
)
select section, object_name, details from report order by section, object_name;

commit;
