# PostgreSQL least privilege and RLS

No production role or grant was changed. No migration or database command was run as part of this review. The environment’s active database was not inspected.

## Source evidence

TypeORM has `synchronize: false`; connection TLS verifies certificates outside explicit loopback development. Existing migrations enable RLS and revoke `anon`/`authenticated` table access for the application tables. This does not prove the Nest runtime role is least-privileged. A prior test report identifies its disposable test connection as superuser `postgres`, which bypasses RLS. The migration `down()` for `SecurePublicSchemaRLS` explicitly disables RLS and grants access; do not run it as part of routine validation.

## Deployment role target

Create a distinct migration owner and runtime login through the database owner/secret manager. The runtime role should be `NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`, have `CONNECT` to the application database, `USAGE` on only required schemas, and only the table/sequence privileges needed by the current TypeORM queries. Do not grant schema `CREATE`, table ownership, or broad `ALL` privileges. Grant migration DDL to a separate role; do not use it in the application process.

Example shape for an operator to adapt after inspecting the actual schema (not executed):

```sql
CREATE ROLE juripredict_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT CONNECT ON DATABASE application_database TO juripredict_app;
GRANT USAGE ON SCHEMA public TO juripredict_app;
-- Add only required table and sequence grants after inventorying runtime queries.
```

Do not copy this example blindly: no password is included and schema/table grants need a deployment-specific inventory.

## Verification required in isolated development

Use a fresh disposable database and the actual proposed non-superuser runtime role. Verify `rolsuper`, `rolbypassrls`, ownership, schema/table/sequence privileges, RLS state and policies for `legal_case`, `legal_case_revision`, `legal_analysis`, `legal_action_step`, `legal_source`, and `legal_source_chunk`. Exercise cross-owner reads/writes and direct SQL under that role. Verify function `SECURITY DEFINER` ownership/search paths before granting execution. Repeat after migrations; never use production data for this check.

## Final source/environment check (2026-11-24)

No production database was contacted. The workspace had no dedicated `TEST_DATABASE_URL`/`.env.test`, no `psql`/`postgres` executables and no active Docker daemon. Migration source enables RLS but contains no `CREATE POLICY` or `FORCE ROW LEVEL SECURITY` for the reviewed tables. Therefore an ordinary non-owner role with no `BYPASSRLS` receives default-deny behavior; a table owner or privileged service role can bypass unless FORCE is set. Since no runtime DB role was identified, no role permission or RLS behavior is claimed as verified. The app role must be tested after a staging/development owner supplies an isolated DB; keep runtime and migration owners separate and do not execute the unsafe migration down method.
