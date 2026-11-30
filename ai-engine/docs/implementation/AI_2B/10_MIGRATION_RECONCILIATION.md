# AI.2B — Migration reconciliation

## Source of truth

The repository has one application schema owner: NestJS/TypeORM, configured by `backend/src/database/data-source.ts`. TypeORM has `synchronize: false` and loads migrations from `backend/src/migrations`. There are **9** local TypeORM migration files. No SQL migrations exist under `supabase/migrations` in the repository.

The nine local files are:

1. `1794847931041-InitialLegalCaseModel.ts`
2. `1794859226830-SecurePublicSchemaRLS.ts`
3. `1794871317453-KnowledgeBaseModel.ts`
4. `1794873886182-LegalSourceFullTextSearch.ts`
5. `1794875000000-LegalSourceVerificationMetadata.ts`
6. `1794876000000-LegalAnalysisPersistence.ts`
7. `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts`
8. `1794877000000-AdminAccountLifecycleAndAudit.ts`
9. `1794878000000-EnforceBackendOnlyDataAccess.ts`

## Live registry comparison

The connected database has no `public.migrations` registry and no application relations in `public`. Therefore **none of the nine local versions can be confirmed as applied on this target**. This does not prove they were never applied in another database. Supabase's Auth and Realtime registries are provider-owned and do not record these TypeORM migrations. The Storage `migrations` table is likewise not the TypeORM registry. No `supabase_migrations.schema_migrations` registry was observed.

Because repository configuration records only `juripredict-e2e-local` while the configured live project ref is different, this registry comparison is not an authorization to migrate. The correct reconciliation status is **unresolved / no application history found on the connected target**.

## Migration characteristics and risk

Static review finds that application migrations create the legal-case, user/role, knowledge-source/chunk, analysis/action-step, and admin-audit schema, and later enforce backend-only access with RLS enabled and public/client-role grants revoked. No application `CREATE POLICY` or `FORCE ROW LEVEL SECURITY` is defined. This is intentionally deny-by-default for client roles and relies on the backend database role bypassing RLS.

The down path in the early `SecurePublicSchemaRLS` migration grants broad access and disables RLS. It is not suitable as an operational rollback without separate review. Do not run rollback paths automatically.

## Reconciliation plan (not executed)

1. Obtain the authoritative hosted project ref through an approved project record and compare it to the configured ref without sharing the connection URL.
2. On that verified environment, perform a schema-only comparison against TypeORM migration expectations and confirm the canonical registry location/configuration.
3. Reconcile any existing application objects and their ownership before recording migration history. Never mark a migration applied merely to bypass execution.
4. Review the unsafe early down path and RLS policy strategy.
5. Only after explicit change approval, use the reviewed TypeORM migration path with a separate migration identity and a backup/rollback plan.

No migration, DDL, or registry mutation was run as part of this assessment.
