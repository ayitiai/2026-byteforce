# Phase 8.6.7 - Final database and migration status

## Environment status

| Environment | Migrations | Database evidence | Status |
|---|---:|---|---|
| Repository source | 9 TypeORM migrations present | `backend/src/migrations`; ordered by timestamp and loaded by `backend/src/database/data-source.ts`; `synchronize: false` | PRESENT |
| Isolated local test | 9/9 applied | Re-run in this audit on disposable PostgreSQL 18.7 loopback cluster; verifier reported no missing/unexpected migrations, columns or constraints | APPLIED AND VERIFIED IN THIS TEST RUN |
| Staging | Unknown | No staging connection or deployment evidence accessed | NON VERIFIED |
| Production | Unknown | No production connection or deployment evidence accessed | NON VERIFIED |

The ephemeral cluster was stopped and removed by `backend/scripts/run-isolated-e2e.mjs`. This does not prove the state of any persistent or remote database.

## Migration inventory

1. `1794847931041-InitialLegalCaseModel.ts` - roles/users and legal cases/revisions.
2. `1794859226830-SecurePublicSchemaRLS.ts` - initial RLS enablement and client-role grant revocation on core tables.
3. `1794871317453-KnowledgeBaseModel.ts` - legal source/chunk schema and full-text support.
4. `1794873886182-LegalSourceFullTextSearch.ts` - generated/search-vector full-text indexes.
5. `1794875000000-LegalSourceVerificationMetadata.ts` - legal-source verification metadata.
6. `1794876000000-LegalAnalysisPersistence.ts` - legal analysis and action-step persistence, constraints and indexes.
7. `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts` - composite owner/case integrity constraints.
8. `1794877000000-AdminAccountLifecycleAndAudit.ts` - user lifecycle status and admin audit log.
9. `1794878000000-EnforceBackendOnlyDataAccess.ts` - RLS and revocation of client-role table privileges across 11 protected tables; rollback intentionally refuses automatic reversal.

The verifier's runtime totals: 10 application tables (the migration bookkeeping table is separate), 11 RLS tables, 87 required columns, 16 migration indexes, 11 primary keys, 9 foreign keys, 4 unique constraints, 4 check constraints, `uuid-ossp` installed, generated full-text column verified, no application triggers. All reported expected counts matched in the isolated run.

## Entities and admin data

The TypeORM DataSource registers `UserEntity`, `UserRole`, `RoleEntity`, `LegalCase`, `LegalCaseRevision`, `LegalSource`, `LegalSourceChunk`, `LegalAnalysis`, `LegalActionStep`, and `AdminAuditLog`. Admin reporting additionally derives metrics from users, cases, analyses, and sources. Users and audit records have persisted lifecycle/read-audit behavior; corpus and legal-source views query existing legal-source data. This does not create persisted admin models for datasets, uploads, model registry, training, deployments, reviews, settings, conversations, or other blocked resources.

## RLS and access limitations

The two security migrations enable RLS and revoke client grants. The current model deliberately declares no row policies: direct PostgREST access by `anon` and `authenticated` is denied; trusted access is expected to pass through Nest. The test asserted RLS and denied SELECT/INSERT/UPDATE/DELETE after `SET ROLE anon` and `SET ROLE authenticated`.

The isolated connection used the `postgres` superuser/table owner with `BYPASSRLS`. The test therefore does not show that an application runtime role is least-privileged or subject to RLS. The app's configured DB identity is environment supplied; runtime roles and grants for staging/production are not known. Validate with the actual intended non-superuser runtime role before release. No direct client row-ownership policy was tested because none exists.

Do not interpret 9/9 local application as applied in staging or production. Do not run migration rollback in a remote environment as part of this report.
