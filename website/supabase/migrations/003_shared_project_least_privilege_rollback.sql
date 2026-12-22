-- Sandbox only: bfkvcdnijsikswhrwbbs. Never apply to products-prod.
-- Restore the exact sequence ACL from permissions_before_003_2026-12-16.csv.
-- All other ACLs and RPC bodies are unchanged by migration 003.

begin;

grant select, update, usage on sequence tab_copier.recovery_email_attempts_id_seq
  to anon, authenticated, service_role;

commit;
