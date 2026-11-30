# AI.2B — Application role design

## Observed baseline

The live connection uses `postgres`: `LOGIN`, `CREATEDB`, `CREATEROLE`, replication, and `BYPASSRLS` are enabled, though it is not a PostgreSQL superuser. The repository's application migrations explicitly anticipate a backend role that bypasses RLS after revoking client grants. `service_role` also has `BYPASSRLS` and is not appropriate as a general-purpose application credential. No application tables currently exist on the inspected database, so table-level runtime privileges cannot be verified.

## Recommended separation

| Identity | Purpose | Intended authority |
|---|---|---|
| Migration operator | Controlled deployment only | Owns application schema objects; DDL only during approved release; not used by running services |
| NestJS runtime | Sole application DB client in current architecture | Least required DML on app tables; no role creation, database creation, replication, or general DDL |
| AI Engine | Private inference service | No direct database credential in the current design; returns embeddings/results through NestJS |
| Local test role | Disposable isolated PostgreSQL tests | Limited to an ephemeral test database; never configured with hosted credentials |

If a future design requires AI Engine to query vectors directly, introduce a separate non-login group role and narrowly scoped login credential only after defining its API boundary. Restrict it to `SELECT` on approved source/chunk data and `SELECT`/append-only `INSERT` on vector records. Avoid `UPDATE`, `DELETE`, schema creation, `BYPASSRLS`, and ownership. Version changes should be appended, with deactivation handled through an audited NestJS operation if required by the repository's vector-store contract.

## RLS policy decision

The repository currently has no RLS policies, so enabling RLS yields default deny to roles that do not bypass it. Preserve that protection for browser-facing Supabase roles. NestJS should remain the trusted service boundary and must enforce tenant/owner checks in its repositories and service layer. If direct authenticated database access is ever introduced, first add explicit policies and test them as each relevant role; do not solve failures by broadening grants or assigning `BYPASSRLS`.

## Actions deliberately not taken

No role, membership, grant, policy, or credential was created or changed. The existing `postgres` credential should not be considered an approved runtime identity based solely on this preflight. Role provisioning requires verified project identity and a separately approved change.
