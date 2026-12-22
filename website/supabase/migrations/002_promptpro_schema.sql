-- Apply only to the shared Sandbox project. Production products-prod is out of scope.
-- Move the PromptPro-only feedback table without copying or dropping its rows.
create schema if not exists promptpro;

do $$
begin
  if to_regclass('promptpro.feedback_submissions') is null then
    if to_regclass('public.feedback_submissions') is null then
      raise exception 'PROMPTPRO_FEEDBACK_TABLE_NOT_FOUND';
    end if;
    execute 'alter table public.feedback_submissions set schema promptpro';
  end if;
end
$$;

grant usage on schema promptpro to service_role;
grant select, insert, update on table promptpro.feedback_submissions to service_role;
