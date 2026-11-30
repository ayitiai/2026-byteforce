# AI.2B.4 — Baseline migration execution

**Outcome: not executed.** No database mutation was attempted in this work.

## Current evidence

- The task brief authorizes the DEVELOPMENT project and the recorded reference is `mngoianmkooynrnaoawc`.
- The prior read-only report records PostgreSQL 17.12, database `postgres`, strict TLS, no application relations in `public`, no `public.migrations`, and the `postgres` role with `BYPASSRLS`. Those are prior observations, not a fresh connection result.
- A fresh TypeORM `migration:show` was attempted against the configured source and failed before connection: DNS returned `ENOTFOUND` for the configured Supabase database host. It displayed no migration status. No URL or credentials are recorded here.
- The repository's `scripts/test-database.mjs` intentionally only migrates a marked loopback `*_test` database. It is not a remote deployment runner and was not bypassed.
- No backup artifact or restore verification was produced. Consequently the backup gate is not satisfied.

## Nine baseline migrations reviewed

| Order | Migration | Up effects / dependencies | Down-path and risk summary |
|---|---|---|---|
| 1 | `1794847931041-InitialLegalCaseModel` | Core roles/users and legal case/revision tables, enum types, indexes and FKs; requires `uuid_generate_v4()` and schema resolution. | Drops baseline objects/data. |
| 2 | `1794859226830-SecurePublicSchemaRLS` | Enables RLS and revokes browser-role access; depends on migration registry. | Unsafe: grants broad access and disables RLS. Do not use as rollback. |
| 3 | `1794871317453-KnowledgeBaseModel` | Creates `public.legal_source` and `public.legal_source_chunk`; chunk PK is UUID `id`; FK `source-id` to source UUID; RLS and browser-role revokes. | Drops both legal source tables and enum types/data. |
| 4 | `1794873886182-LegalSourceFullTextSearch` | Adds generated French `searchVector` and GIN index to `legal_source_chunk`. | Drops index and generated column. |
| 5 | `1794875000000-LegalSourceVerificationMetadata` | Adds verification fields to `legal_source`. | Drops the fields and their data. |
| 6 | `1794876000000-LegalAnalysisPersistence` | Creates analysis/action-step persistence, constraints, indexes and FKs; depends on users/cases. | Drops analysis/action data and tables. |
| 7 | `1794876500000-LegalAnalysisOwnerCaseIntegrity` | Adds owner/case consistency constraint and FK. | Removes integrity enforcement. |
| 8 | `1794877000000-AdminAccountLifecycleAndAudit` | Adds user lifecycle metadata and audit table; no raw legal content intended in audit. | Removes added data/schema. |
| 9 | `1794878000000-EnforceBackendOnlyDataAccess` | Enables RLS and revokes client/public privileges across application tables. | Refuses rollback. |

No data backfill, migration record insertion, migration repair, or migration run occurred. The source table is defined by migration 3 and its entity maps to the default `public` schema; existence on the current remote target was not freshly verified. Prior reports found no public application tables, which alone does not prove the current target is empty or reconciled.

## Required before a controlled deployment

Restore DNS/network reachability, repeat identity/TLS/version/schema/history preflight, inspect API-exposed schemas, produce and verify an authorized backup, compare the target against every migration's expected objects, then use an approved TypeORM deployment path. Stop on any mismatch. Preserve existing data and do not use the historical unsafe down path.
