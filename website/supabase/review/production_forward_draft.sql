-- REVIEW DRAFT ONLY, products-prod (vkdvzyfefnbgqjzqpzvp).
-- Verify the connection, backup, release window and rehearsed rollback first.
-- These drafts deliberately roll back at the end. Review a separate execution copy.
-- In the verified target session, set promptpro.approved_project_ref only after approval.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $preflight$
DECLARE
  item record;
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Expected migration owner postgres';
  END IF;
  IF current_setting('promptpro.approved_project_ref', true) IS DISTINCT FROM 'vkdvzyfefnbgqjzqpzvp' THEN
    RAISE EXCEPTION 'Set the approved project ref only after verifying the connection target';
  END IF;
  IF to_regnamespace('tab_copier') IS NOT NULL OR to_regnamespace('promptpro') IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected product schema state';
  END IF;

  FOR item IN SELECT * FROM (VALUES
    ('public.activations', 'tab_copier.activations', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.feedback_submissions', 'promptpro.feedback_submissions', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.licenses', 'tab_copier.licenses', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.orders', 'tab_copier.orders', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.payment_events', 'tab_copier.payment_events', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.paypal_transaction_aliases', 'tab_copier.paypal_transaction_aliases', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.purchase_sessions', 'tab_copier.purchase_sessions', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.rate_buckets', 'tab_copier.rate_buckets', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.recovery_email_attempts', 'tab_copier.recovery_email_attempts', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.recovery_sessions', 'tab_copier.recovery_sessions', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.recovery_tokens', 'tab_copier.recovery_tokens', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.trial_payers', 'tab_copier.trial_payers', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[]),
    ('public.trial_purchase_emails', 'tab_copier.trial_purchase_emails', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arwdDxtm/postgres']::text[])
  ) AS expected(object_name, other_name, acl) LOOP
    IF to_regclass(item.other_name) IS NOT NULL OR NOT EXISTS (
      SELECT 1 FROM pg_class c WHERE c.oid = to_regclass(item.object_name)
        AND c.relkind = 'r' AND c.relowner = 'postgres'::regrole AND c.relrowsecurity
        AND ARRAY(SELECT a::text FROM unnest(c.relacl) AS a ORDER BY a::text)
          = ARRAY(SELECT a FROM unnest(item.acl) AS a ORDER BY a)
    ) THEN RAISE EXCEPTION 'Unexpected table or ACL: %', item.object_name; END IF;
  END LOOP;

  FOR item IN SELECT * FROM (VALUES
    ('public.activate_purchase(uuid,text,uuid,text)', 'tab_copier.activate_purchase(uuid,text,uuid,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.claim_checkout_capture(uuid,text)', 'tab_copier.claim_checkout_capture(uuid,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.claim_trial_purchase_email(uuid)', 'tab_copier.claim_trial_purchase_email(uuid)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.close_checkout_order(uuid,text,text,boolean)', 'tab_copier.close_checkout_order(uuid,text,text,boolean)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.confirm_recovery(text)', 'tab_copier.confirm_recovery(text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.consume_rate(text,integer)', 'tab_copier.consume_rate(text,integer)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.exchange_checkout(text,text)', 'tab_copier.exchange_checkout(text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.issue_recovery(uuid,uuid,text,text)', 'tab_copier.issue_recovery(uuid,uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.record_capture(uuid,text,text)', 'tab_copier.record_capture(uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.record_capture(uuid,text,text,text)', 'tab_copier.record_capture(uuid,text,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.record_transaction_alias(text,uuid,text,text)', 'tab_copier.record_transaction_alias(text,uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.redeem_recovery(uuid,text,uuid,text)', 'tab_copier.redeem_recovery(uuid,text,uuid,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.refresh_activation(text,uuid)', 'tab_copier.refresh_activation(text,uuid)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.reserve_checkout_order(uuid,text,text,integer,text,uuid)', 'tab_copier.reserve_checkout_order(uuid,text,text,integer,text,uuid)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.reserve_order(uuid,text,text,integer)', 'tab_copier.reserve_order(uuid,text,text,integer)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.reserve_order(uuid,text,text,integer,text)', 'tab_copier.reserve_order(uuid,text,text,integer,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.reserve_recovery_email(uuid,text,text)', 'tab_copier.reserve_recovery_email(uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.resume_checkout(uuid,text,text)', 'tab_copier.resume_checkout(uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('public.revoke_order(text,text)', 'tab_copier.revoke_order(text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[])
  ) AS expected(signature, other_signature, acl) LOOP
    IF false OR NOT EXISTS (
      SELECT 1 FROM pg_proc p WHERE p.oid = to_regprocedure(item.signature)
        AND p.prokind = 'f' AND p.proowner = 'postgres'::regrole AND p.prosecdef
        AND p.proconfig = ARRAY['search_path=public, pg_temp']::text[]
        AND ARRAY(SELECT a::text FROM unnest(p.proacl) AS a ORDER BY a::text)
          = ARRAY(SELECT a FROM unnest(item.acl) AS a ORDER BY a)
    ) THEN RAISE EXCEPTION 'Unexpected function or ACL: %', item.signature; END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_depend d ON d.classid = 'pg_class'::regclass AND d.objid = c.oid
      AND d.refclassid = 'pg_class'::regclass AND d.deptype = 'i'
    JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
    WHERE c.oid = to_regclass('public.recovery_email_attempts_id_seq') AND c.relkind = 'S'
      AND d.refobjid = to_regclass('public.recovery_email_attempts') AND a.attname = 'id'
      AND ARRAY(SELECT entry::text FROM unnest(c.relacl) AS entry ORDER BY entry::text)
        = ARRAY(SELECT entry FROM unnest(ARRAY['postgres=rwU/postgres', 'anon=rwU/postgres', 'authenticated=rwU/postgres', 'service_role=rwU/postgres']::text[]) AS entry ORDER BY entry)
  ) THEN RAISE EXCEPTION 'Unexpected identity sequence or ACL'; END IF;
END
$preflight$;

-- Confirm the four original bodies before replacing their qualified calls.
DO $check_definitions$
BEGIN
  IF replace(pg_get_functiondef('public.claim_checkout_capture(uuid,text)'::regprocedure), chr(13), '') IS DISTINCT FROM replace($expected$CREATE OR REPLACE FUNCTION public.claim_checkout_capture(p_order uuid, p_provider text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
                        declare claimed boolean; begin
                         update orders set capture_started_at=coalesce(capture_started_at,now())
                          where id=p_order and provider_order_id=p_provider and status='created' and closed_at is null;
                           claimed:=found;
                            if claimed then perform public.claim_trial_purchase_email(p_order); end if;
                             return claimed;
                             end $function$
$expected$, chr(13), '') THEN
    RAISE EXCEPTION 'Review changed production definition: public.claim_checkout_capture(uuid,text)';
  END IF;
  IF replace(pg_get_functiondef('public.record_capture(uuid,text,text,text)'::regprocedure), chr(13), '') IS DISTINCT FROM replace($expected$CREATE OR REPLACE FUNCTION public.record_capture(p_order uuid, p_capture text, p_payer text, p_payer_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
                             declare result jsonb; begin
                              result:=public.record_capture(p_order,p_capture,p_payer);
                               if result->>'status'='paid' and p_payer_email is not null and length(p_payer_email)<=254 and p_payer_email ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$' then
                                 update orders set paypal_payer_email=lower(trim(p_payer_email)) where id=p_order and provider_capture_id=p_capture;
                                  end if;
                                   return result;
                                   end $function$
$expected$, chr(13), '') THEN
    RAISE EXCEPTION 'Review changed production definition: public.record_capture(uuid,text,text,text)';
  END IF;
  IF replace(pg_get_functiondef('public.reserve_checkout_order(uuid,text,text,integer,text,uuid)'::regprocedure), chr(13), '') IS DISTINCT FROM replace($expected$CREATE OR REPLACE FUNCTION public.reserve_checkout_order(p_purchase uuid, p_website text, p_plan text, p_amount integer, p_email text, p_expected uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
                   declare s purchase_sessions; current_id uuid; begin
                    select * into s from purchase_sessions where id=p_purchase and website_hash=p_website for update;
                     if not found then raise exception 'UNAUTHORIZED'; end if;
                      if p_expected is not null then
                        select id into current_id from orders where purchase_id=s.id and closed_at is null for update;
                          if current_id is distinct from p_expected then raise exception 'ORDER_CHANGED'; end if;
                           end if;
                            return public.reserve_order(p_purchase,p_website,p_plan,p_amount,p_email);
                            end $function$
$expected$, chr(13), '') THEN
    RAISE EXCEPTION 'Review changed production definition: public.reserve_checkout_order(uuid,text,text,integer,text,uuid)';
  END IF;
  IF replace(pg_get_functiondef('public.reserve_order(uuid,text,text,integer,text)'::regprocedure), chr(13), '') IS DISTINCT FROM replace($expected$CREATE OR REPLACE FUNCTION public.reserve_order(p_purchase uuid, p_website text, p_plan text, p_amount integer, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
                 declare o orders; begin
                  if p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$' then raise exception 'INVALID_PURCHASE_EMAIL'; end if;
                   select * into o from jsonb_populate_record(null::orders,public.reserve_order(p_purchase,p_website,p_plan,p_amount));
                    if o.status<>'created' then return to_jsonb(o); end if;
                     if o.purchase_email is not null and o.purchase_email<>lower(trim(p_email)) then raise exception 'PURCHASE_EMAIL_LOCKED'; end if;
                      update orders set purchase_email=lower(trim(p_email)) where id=o.id returning * into o;
                       perform public.claim_trial_purchase_email(o.id);
                        return to_jsonb(o);
                        end $function$
$expected$, chr(13), '') THEN
    RAISE EXCEPTION 'Review changed production definition: public.reserve_order(uuid,text,text,integer,text)';
  END IF;
END
$check_definitions$;

CREATE SCHEMA tab_copier AUTHORIZATION postgres;
CREATE SCHEMA promptpro AUTHORIZATION postgres;
GRANT USAGE ON SCHEMA tab_copier, promptpro TO service_role;

-- SET SCHEMA keeps the table OID, data, indexes, constraints and attached identity sequence.
ALTER TABLE public.activations SET SCHEMA tab_copier;
ALTER TABLE public.feedback_submissions SET SCHEMA promptpro;
ALTER TABLE public.licenses SET SCHEMA tab_copier;
ALTER TABLE public.orders SET SCHEMA tab_copier;
ALTER TABLE public.payment_events SET SCHEMA tab_copier;
ALTER TABLE public.paypal_transaction_aliases SET SCHEMA tab_copier;
ALTER TABLE public.purchase_sessions SET SCHEMA tab_copier;
ALTER TABLE public.rate_buckets SET SCHEMA tab_copier;
ALTER TABLE public.recovery_email_attempts SET SCHEMA tab_copier;
ALTER TABLE public.recovery_sessions SET SCHEMA tab_copier;
ALTER TABLE public.recovery_tokens SET SCHEMA tab_copier;
ALTER TABLE public.trial_payers SET SCHEMA tab_copier;
ALTER TABLE public.trial_purchase_emails SET SCHEMA tab_copier;

ALTER FUNCTION public.activate_purchase(uuid,text,uuid,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.claim_checkout_capture(uuid,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.claim_trial_purchase_email(uuid) SET SCHEMA tab_copier;
ALTER FUNCTION public.close_checkout_order(uuid,text,text,boolean) SET SCHEMA tab_copier;
ALTER FUNCTION public.confirm_recovery(text) SET SCHEMA tab_copier;
ALTER FUNCTION public.consume_rate(text,integer) SET SCHEMA tab_copier;
ALTER FUNCTION public.exchange_checkout(text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.issue_recovery(uuid,uuid,text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.record_capture(uuid,text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.record_capture(uuid,text,text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.record_transaction_alias(text,uuid,text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.redeem_recovery(uuid,text,uuid,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.refresh_activation(text,uuid) SET SCHEMA tab_copier;
ALTER FUNCTION public.reserve_checkout_order(uuid,text,text,integer,text,uuid) SET SCHEMA tab_copier;
ALTER FUNCTION public.reserve_order(uuid,text,text,integer) SET SCHEMA tab_copier;
ALTER FUNCTION public.reserve_order(uuid,text,text,integer,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.reserve_recovery_email(uuid,text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.resume_checkout(uuid,text,text) SET SCHEMA tab_copier;
ALTER FUNCTION public.revoke_order(text,text) SET SCHEMA tab_copier;

-- Retain each production body and its live payment behavior.
CREATE OR REPLACE FUNCTION tab_copier.claim_checkout_capture(p_order uuid, p_provider text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'tab_copier', 'pg_temp'
AS $function$
                        declare claimed boolean; begin
                         update orders set capture_started_at=coalesce(capture_started_at,now())
                          where id=p_order and provider_order_id=p_provider and status='created' and closed_at is null;
                           claimed:=found;
                            if claimed then perform tab_copier.claim_trial_purchase_email(p_order); end if;
                             return claimed;
                             end $function$;

CREATE OR REPLACE FUNCTION tab_copier.record_capture(p_order uuid, p_capture text, p_payer text, p_payer_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'tab_copier', 'pg_temp'
AS $function$
                             declare result jsonb; begin
                              result:=tab_copier.record_capture(p_order,p_capture,p_payer);
                               if result->>'status'='paid' and p_payer_email is not null and length(p_payer_email)<=254 and p_payer_email ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$' then
                                 update orders set paypal_payer_email=lower(trim(p_payer_email)) where id=p_order and provider_capture_id=p_capture;
                                  end if;
                                   return result;
                                   end $function$;

CREATE OR REPLACE FUNCTION tab_copier.reserve_checkout_order(p_purchase uuid, p_website text, p_plan text, p_amount integer, p_email text, p_expected uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'tab_copier', 'pg_temp'
AS $function$
                   declare s purchase_sessions; current_id uuid; begin
                    select * into s from purchase_sessions where id=p_purchase and website_hash=p_website for update;
                     if not found then raise exception 'UNAUTHORIZED'; end if;
                      if p_expected is not null then
                        select id into current_id from orders where purchase_id=s.id and closed_at is null for update;
                          if current_id is distinct from p_expected then raise exception 'ORDER_CHANGED'; end if;
                           end if;
                            return tab_copier.reserve_order(p_purchase,p_website,p_plan,p_amount,p_email);
                            end $function$;

CREATE OR REPLACE FUNCTION tab_copier.reserve_order(p_purchase uuid, p_website text, p_plan text, p_amount integer, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'tab_copier', 'pg_temp'
AS $function$
                 declare o orders; begin
                  if p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$' then raise exception 'INVALID_PURCHASE_EMAIL'; end if;
                   select * into o from jsonb_populate_record(null::orders,tab_copier.reserve_order(p_purchase,p_website,p_plan,p_amount));
                    if o.status<>'created' then return to_jsonb(o); end if;
                     if o.purchase_email is not null and o.purchase_email<>lower(trim(p_email)) then raise exception 'PURCHASE_EMAIL_LOCKED'; end if;
                      update orders set purchase_email=lower(trim(p_email)) where id=o.id returning * into o;
                       perform tab_copier.claim_trial_purchase_email(o.id);
                        return to_jsonb(o);
                        end $function$;

ALTER FUNCTION tab_copier.activate_purchase(uuid,text,uuid,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.claim_trial_purchase_email(uuid) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.close_checkout_order(uuid,text,text,boolean) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.confirm_recovery(text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.consume_rate(text,integer) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.exchange_checkout(text,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.issue_recovery(uuid,uuid,text,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.record_capture(uuid,text,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.record_transaction_alias(text,uuid,text,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.redeem_recovery(uuid,text,uuid,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.refresh_activation(text,uuid) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.reserve_order(uuid,text,text,integer) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.reserve_recovery_email(uuid,text,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.resume_checkout(uuid,text,text) SET search_path TO tab_copier, pg_temp;
ALTER FUNCTION tab_copier.revoke_order(text,text) SET search_path TO tab_copier, pg_temp;

-- Take away only the grants absent from the reviewed target matrix.
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.activations FROM service_role;
REVOKE SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE promptpro.feedback_submissions FROM service_role;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.licenses FROM service_role;
REVOKE INSERT, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.orders FROM service_role;
REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.payment_events FROM service_role;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.paypal_transaction_aliases FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.purchase_sessions FROM service_role;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.rate_buckets FROM service_role;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.recovery_email_attempts FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.recovery_sessions FROM service_role;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.recovery_tokens FROM service_role;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.trial_payers FROM service_role;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE tab_copier.trial_purchase_emails FROM service_role;
REVOKE EXECUTE ON FUNCTION tab_copier.claim_trial_purchase_email(uuid) FROM service_role;
REVOKE EXECUTE ON FUNCTION tab_copier.record_capture(uuid,text,text) FROM service_role;
REVOKE EXECUTE ON FUNCTION tab_copier.reserve_order(uuid,text,text,integer) FROM service_role;
REVOKE EXECUTE ON FUNCTION tab_copier.reserve_order(uuid,text,text,integer,text) FROM service_role;
REVOKE SELECT, UPDATE, USAGE ON SEQUENCE tab_copier.recovery_email_attempts_id_seq FROM anon, authenticated, service_role;

-- Recheck the target matrix and schema locations inside the transaction.
DO $postflight$
DECLARE
  item record;
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Expected migration owner postgres';
  END IF;
  IF current_setting('promptpro.approved_project_ref', true) IS DISTINCT FROM 'vkdvzyfefnbgqjzqpzvp' THEN
    RAISE EXCEPTION 'Set the approved project ref only after verifying the connection target';
  END IF;
  IF to_regnamespace('tab_copier') IS NULL OR to_regnamespace('promptpro') IS NULL THEN
    RAISE EXCEPTION 'Unexpected product schema state';
  END IF;

  FOR item IN SELECT * FROM (VALUES
    ('tab_copier.activations', 'public.activations', ARRAY['postgres=arwdDxtm/postgres']::text[]),
    ('promptpro.feedback_submissions', 'public.feedback_submissions', ARRAY['postgres=arwdDxtm/postgres', 'service_role=a/postgres']::text[]),
    ('tab_copier.licenses', 'public.licenses', ARRAY['postgres=arwdDxtm/postgres', 'service_role=r/postgres']::text[]),
    ('tab_copier.orders', 'public.orders', ARRAY['postgres=arwdDxtm/postgres', 'service_role=rw/postgres']::text[]),
    ('tab_copier.payment_events', 'public.payment_events', ARRAY['postgres=arwdDxtm/postgres', 'service_role=arw/postgres']::text[]),
    ('tab_copier.paypal_transaction_aliases', 'public.paypal_transaction_aliases', ARRAY['postgres=arwdDxtm/postgres', 'service_role=r/postgres']::text[]),
    ('tab_copier.purchase_sessions', 'public.purchase_sessions', ARRAY['postgres=arwdDxtm/postgres', 'service_role=ar/postgres']::text[]),
    ('tab_copier.rate_buckets', 'public.rate_buckets', ARRAY['postgres=arwdDxtm/postgres']::text[]),
    ('tab_copier.recovery_email_attempts', 'public.recovery_email_attempts', ARRAY['postgres=arwdDxtm/postgres']::text[]),
    ('tab_copier.recovery_sessions', 'public.recovery_sessions', ARRAY['postgres=arwdDxtm/postgres', 'service_role=ar/postgres']::text[]),
    ('tab_copier.recovery_tokens', 'public.recovery_tokens', ARRAY['postgres=arwdDxtm/postgres']::text[]),
    ('tab_copier.trial_payers', 'public.trial_payers', ARRAY['postgres=arwdDxtm/postgres']::text[]),
    ('tab_copier.trial_purchase_emails', 'public.trial_purchase_emails', ARRAY['postgres=arwdDxtm/postgres']::text[])
  ) AS expected(object_name, other_name, acl) LOOP
    IF to_regclass(item.other_name) IS NOT NULL OR NOT EXISTS (
      SELECT 1 FROM pg_class c WHERE c.oid = to_regclass(item.object_name)
        AND c.relkind = 'r' AND c.relowner = 'postgres'::regrole AND c.relrowsecurity
        AND ARRAY(SELECT a::text FROM unnest(c.relacl) AS a ORDER BY a::text)
          = ARRAY(SELECT a FROM unnest(item.acl) AS a ORDER BY a)
    ) THEN RAISE EXCEPTION 'Unexpected table or ACL: %', item.object_name; END IF;
  END LOOP;

  FOR item IN SELECT * FROM (VALUES
    ('tab_copier.activate_purchase(uuid,text,uuid,text)', 'public.activate_purchase(uuid,text,uuid,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.claim_checkout_capture(uuid,text)', 'public.claim_checkout_capture(uuid,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.claim_trial_purchase_email(uuid)', 'public.claim_trial_purchase_email(uuid)', ARRAY['postgres=X/postgres']::text[]),
    ('tab_copier.close_checkout_order(uuid,text,text,boolean)', 'public.close_checkout_order(uuid,text,text,boolean)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.confirm_recovery(text)', 'public.confirm_recovery(text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.consume_rate(text,integer)', 'public.consume_rate(text,integer)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.exchange_checkout(text,text)', 'public.exchange_checkout(text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.issue_recovery(uuid,uuid,text,text)', 'public.issue_recovery(uuid,uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.record_capture(uuid,text,text)', 'public.record_capture(uuid,text,text)', ARRAY['postgres=X/postgres']::text[]),
    ('tab_copier.record_capture(uuid,text,text,text)', 'public.record_capture(uuid,text,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.record_transaction_alias(text,uuid,text,text)', 'public.record_transaction_alias(text,uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.redeem_recovery(uuid,text,uuid,text)', 'public.redeem_recovery(uuid,text,uuid,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.refresh_activation(text,uuid)', 'public.refresh_activation(text,uuid)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.reserve_checkout_order(uuid,text,text,integer,text,uuid)', 'public.reserve_checkout_order(uuid,text,text,integer,text,uuid)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.reserve_order(uuid,text,text,integer)', 'public.reserve_order(uuid,text,text,integer)', ARRAY['postgres=X/postgres']::text[]),
    ('tab_copier.reserve_order(uuid,text,text,integer,text)', 'public.reserve_order(uuid,text,text,integer,text)', ARRAY['postgres=X/postgres']::text[]),
    ('tab_copier.reserve_recovery_email(uuid,text,text)', 'public.reserve_recovery_email(uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.resume_checkout(uuid,text,text)', 'public.resume_checkout(uuid,text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[]),
    ('tab_copier.revoke_order(text,text)', 'public.revoke_order(text,text)', ARRAY['postgres=X/postgres', 'service_role=X/postgres']::text[])
  ) AS expected(signature, other_signature, acl) LOOP
    IF to_regprocedure(item.other_signature) IS NOT NULL OR NOT EXISTS (
      SELECT 1 FROM pg_proc p WHERE p.oid = to_regprocedure(item.signature)
        AND p.prokind = 'f' AND p.proowner = 'postgres'::regrole AND p.prosecdef
        AND p.proconfig = ARRAY['search_path=tab_copier, pg_temp']::text[]
        AND ARRAY(SELECT a::text FROM unnest(p.proacl) AS a ORDER BY a::text)
          = ARRAY(SELECT a FROM unnest(item.acl) AS a ORDER BY a)
    ) THEN RAISE EXCEPTION 'Unexpected function or ACL: %', item.signature; END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_depend d ON d.classid = 'pg_class'::regclass AND d.objid = c.oid
      AND d.refclassid = 'pg_class'::regclass AND d.deptype = 'i'
    JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
    WHERE c.oid = to_regclass('tab_copier.recovery_email_attempts_id_seq') AND c.relkind = 'S'
      AND d.refobjid = to_regclass('tab_copier.recovery_email_attempts') AND a.attname = 'id'
      AND ARRAY(SELECT entry::text FROM unnest(c.relacl) AS entry ORDER BY entry::text)
        = ARRAY(SELECT entry FROM unnest(ARRAY['postgres=rwU/postgres']::text[]) AS entry ORDER BY entry)
  ) THEN RAISE EXCEPTION 'Unexpected identity sequence or ACL'; END IF;
END
$postflight$;
ROLLBACK;
