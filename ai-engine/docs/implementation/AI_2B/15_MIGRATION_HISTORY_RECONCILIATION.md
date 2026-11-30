# AI.2B.2 — Migration history reconciliation

**Date:** 2026-11-29  
**Database inspection:** read-only; no migration command or write was run.

## Ownership decision

NestJS/TypeORM is the sole owner of application schema and migration history, through `backend/src/database/data-source.ts` and `backend/src/migrations`. The data source disables TypeORM `synchronize`. The repository contains no SQL migration files under `supabase/migrations`, and Supabase-managed Auth/Realtime/Storage migration registries are not application migration histories. Do not add a competing Supabase migration stream for application tables.

## Local migration inventory

**Local TypeORM migration count: 9.**

| Timestamp | Migration |
|---|---|
| 1794847931041 | `InitialLegalCaseModel` |
| 1794859226830 | `SecurePublicSchemaRLS` |
| 1794871317453 | `KnowledgeBaseModel` |
| 1794873886182 | `LegalSourceFullTextSearch` |
| 1794875000000 | `LegalSourceVerificationMetadata` |
| 1794876000000 | `LegalAnalysisPersistence` |
| 1794876500000 | `LegalAnalysisOwnerCaseIntegrity` |
| 1794877000000 | `AdminAccountLifecycleAndAudit` |
| 1794878000000 | `EnforceBackendOnlyDataAccess` |

The project-reference comparison is MATCH against the owner-supplied expected reference; see [14_AUTHORIZED_PROJECT_IDENTITY.md](14_AUTHORIZED_PROJECT_IDENTITY.md). The environment lifecycle classification remains unknown.

## Remote history and schema findings

| Check | Read-only observation |
|---|---|
| TypeORM `public.migrations` table | Absent |
| Application TypeORM migration records found | 0 |
| Supabase CLI `supabase_migrations.schema_migrations` | Absent |
| Local Supabase SQL migration files | 0 |
| `auth.schema_migrations` | Present; 85 provider records |
| `realtime.schema_migrations` | Present; 97 provider records |
| `storage.migrations` | Present; 0 readable records |
| Non-system relations in `public` | 0 |
| Installed pgvector extension | No; extension is available |

The Auth, Realtime, and Storage histories are provider-owned and are not evidence that application TypeORM migrations ran. The application migrations create these expected `public` tables: `roles`, `user-role`, `user`, `legal_case_revision`, `legal_case`, `legal_source`, `legal_source_chunk`, `legal_analysis`, `legal_action_step`, and `admin_audit_log`. None is present in the inspected `public` relation catalog. TypeORM's `public.migrations` table is also absent.

## Applied, missing, and unknown

- **Applied records found for the nine local migrations:** 0.
- **Records absent from the available application history:** all 9 local versions; no application history table exists on this database.
- **Confirmed unapplied migrations:** not determinable from registry absence alone. The empty `public` schema is consistent with none applied, but cannot establish what happened in another schema/database or whether a registry was removed.
- **Unknown application migration records:** none can be enumerated because the application registry is absent. Provider migration versions are intentionally excluded from the application count.
- **Schema discrepancy:** expected application relations are absent from `public`; actual application schema is not reconciled with the local migration chain.

Do not insert migration history records to make the registry appear current. Do not infer that the nine migrations can be safely applied until the owner confirms the environment class and schema baseline is reconciled. The early `SecurePublicSchemaRLS` down path has broad grants/RLS disable behavior and needs a separate rollback review.

No migration, schema repair, or registry mutation was performed.
