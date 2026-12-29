-- point_ledger 只追加、不修改、不删除。
-- 本地 PGlite / 自建 Postgres 用触发器强制；生产 Supabase 还需执行：
--   REVOKE UPDATE, DELETE ON point_ledger FROM app_role;

CREATE OR REPLACE FUNCTION forbid_point_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'point_ledger is append-only: % is not allowed', TG_OP;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS point_ledger_append_only ON "point_ledger";
--> statement-breakpoint
CREATE TRIGGER point_ledger_append_only
BEFORE UPDATE OR DELETE ON "point_ledger"
FOR EACH ROW EXECUTE FUNCTION forbid_point_ledger_mutation();
