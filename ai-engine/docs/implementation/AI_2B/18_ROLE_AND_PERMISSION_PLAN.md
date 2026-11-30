# AI.2B.3 — Role and permission plan

**No roles, memberships, grants, or credentials were created or changed.** Provision only after the approval gate in [17_CONTROLLED_DEPLOYMENT_PLAN.md](17_CONTROLLED_DEPLOYMENT_PLAN.md) passes.

## Separation of duties

| Role/identity | Login lifecycle | Required access | Explicitly excluded |
|---|---|---|---|
| `juripredict_migrator` | Short-lived release credential; inactive outside deployment | Own application objects in the approved schema; execute approved DDL migrations; required extension-install capability if Supabase permits it | Runtime requests, public/client API, permanent service use, superuser, `BYPASSRLS` |
| `juripredict_nest_runtime` | Service-only credential rotated through secret manager | Narrow DML on NestJS-owned tables; use required UUID function; execute reviewed application operations | DDL, database/role creation, replication, `BYPASSRLS`, access to Supabase internal schemas |
| `juripredict_ai_vector` | **Not needed in current architecture**; create only if separately approved direct DB access is adopted | If adopted: `SELECT` on eligible vector records and only necessary source metadata; append-only `INSERT` to vector records; optionally a narrowly reviewed retrieval function | Approval/status changes, unrelated user/case tables, DDL, `UPDATE`/`DELETE`, database/role creation, `BYPASSRLS` |
| `juripredict_test` | Ephemeral CI/local disposable instance only | Create/drop objects only inside its isolated throwaway database | Any hosted credentials, host, or database used by development/staging/production |

Role names are proposals, not evidence of existing roles. Do not grant one role to another merely for convenience. Use separate credentials and connection pools for each service identity. Never place database credentials in React/Vite configuration.

## NestJS and RLS

The existing migrations enable RLS and revoke client-role grants, but define no `CREATE POLICY`; without a matching policy the tables fail closed for ordinary roles. The historical migrations explicitly rely on `postgres`'s `BYPASSRLS`. Replace that operational dependency before using a non-bypass runtime role: add reviewed policies for the backend role and, where feasible, transaction-local authenticated actor/tenant context set only after NestJS authentication. Keep owner/admin checks in NestJS regardless of database policies.

Do not disable RLS, use `service_role`, make the runtime table owner, or grant `BYPASSRLS` to avoid policy failures. If a reviewed app policy cannot express the intended boundary, keep the database private to NestJS and design a narrow stored operation rather than broadening role power. Audit/admin cross-owner reads must be explicit, separately authorized, and logged.

## AI Engine boundary

Current source defines `EmbeddingRecord` and a `VectorStore` protocol but no enabled DB adapter. Preferred first deployment: AI Engine computes a versioned embedding, returns it to the authenticated internal NestJS API, and NestJS writes it using its reviewed repository transaction. The model must never set its own source approval or `rag_eligible` flags; NestJS derives eligibility from the approved source/chunk record.

If later approving direct AI Engine DB access, limit `juripredict_ai_vector` to the embedding relation and a read-only eligibility view or approved retrieval function. Do not allow it to read user/password/case/analysis tables. Prefer `INSERT` plus `SELECT`; represent supersession as append-only version state handled through a reviewed path, not unrestricted destructive updates.

## Permission inventory to validate before grant design

- Database: `CONNECT` only on the approved database; no `CREATE` or `TEMP` unless a documented runtime feature requires it.
- Application schema: `USAGE`; no `CREATE` to runtime roles.
- Tables: explicit per-table and per-operation DML only; sequence access only for sequences actually used.
- pgvector: required `USAGE` on its installation schema and narrowly scoped type/operator resolution; keep function/operator access available without broad schema creation rights.
- RLS: enabled for sensitive tables, no public `anon`/`authenticated` access, and no reliance on a bypass attribute.
- Verification: inspect effective privileges and test as the exact non-owner role. Catalog grants alone do not prove row-level behavior.

The live database's `postgres` role is privileged (`CREATEDB`, `CREATEROLE`, replication and `BYPASSRLS` were observed); it must not become a permanent application credential. The currently inspected schema had no application tables, so final table grants and policies cannot yet be validated.
