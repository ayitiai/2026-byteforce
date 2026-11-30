# AI.3F — Local integration test report

## Outcome

**No AI.3F tests were executed.** The required approval gate failed, so schema-writing and database tests were not authorized. No local service, PostgreSQL container, Supabase endpoint, or migration command was run in this phase.

AI.3D's prior report records 40 focused NestJS tests and a successful build for the private client and pure in-memory revalidator. That is prior component evidence, not a database-backed revalidation result and not a test rerun for AI.3F.

## Planned local test stages after approval

1. TypeORM entity metadata/constraint tests and migration statement unit tests without connecting to a DB, after approved entity implementation.
2. New disposable local PostgreSQL/pgvector instance (never AI.2B.5 test DB or retained backup-rehearsal target) with a fresh synthetic schema.
3. Persistence tests for source version immutability, append-only decisions/evidence, transaction rollback, concurrency/revision allocation and FK/check failures.
4. Permission tests using distinct least-privilege local roles; verify FastAPI read-only and reviewer authorization through NestJS.
5. Repository adapter tests for missing/stale/conflicting metadata and exact embedding binding.
6. Local NestJS → mocked or isolated FastAPI → TypeORM lookup → AI.3D revalidator test, then (only if a compatible schema is available) an isolated service integration without public routes or generation.

## Restore readiness note

AI.2B.7B did not demonstrate full restoration: the schema-only attempt failed at `supabase_vault` unavailable in the generic PostgreSQL image and its transaction rolled back. AI.2B.7C explains the extension dependency. This is separate from AI.3F schema approval. Before AI.3G, recovery owners must define whether full Supabase-managed schema/Vault recovery is required and complete a reviewed isolated compatible rehearsal or explicitly approved scoped alternative. Do not edit the archive or remove Vault TOC entries to make a partial restore appear complete.

## Safety record

No database connection, RLS/grant test, fixture insert, schema, migration, test role, restore or dependency installation occurred. No legal metadata was created, and no source was marked eligible.
