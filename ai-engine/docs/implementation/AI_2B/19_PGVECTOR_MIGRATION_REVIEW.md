# AI.2B.3 — pgvector migration review

**Review status:** proposal only; no migration file has been added or run.  
**Decision:** TypeORM is the sole application migration owner. Implementation is gated on environment approval and nine-migration reconciliation.

## Existing migration chain and dependencies

| Order / file | Main effect | Dependency / review note |
|---|---|---|
| `1794847931041-InitialLegalCaseModel.ts` | `roles`, `user-role`, `user`, legal cases/revisions, enum types, indexes and foreign keys | Assumes `uuid_generate_v4()` exists; observed database had `uuid-ossp` installed in `extensions`. Creates some objects without explicit schema qualification and relies on `search_path`. |
| `1794859226830-SecurePublicSchemaRLS.ts` | Enables RLS and revokes `anon`/`authenticated` on core tables and TypeORM's `migrations` table | Depends on TypeORM registry existing before the migration runs. Its `down` grants `ALL` to client roles and disables RLS; unsafe for unattended rollback. |
| `1794871317453-KnowledgeBaseModel.ts` | Legal source/chunk tables, enums, indexes, FK; RLS/revokes | Depends on the initial jurisdiction enum and UUID function. This is the parent schema for embedding rows. |
| `1794873886182-LegalSourceFullTextSearch.ts` | Generated French `tsvector` and GIN index on source chunks | Depends on `legal_source_chunk`; vector storage was explicitly deferred. |
| `1794875000000-LegalSourceVerificationMetadata.ts` | Source verification fields | Depends on `legal_source`; review nullable/constraint strategy against entity and policy. |
| `1794876000000-LegalAnalysisPersistence.ts` | Analysis/action tables, checks, indexes, FKs; RLS/revokes | Depends on user and legal-case relations. RLS has no application policy. |
| `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts` | Composite owner/case uniqueness and FK | Depends on legal case and analysis migration; enforce owner/case consistency. |
| `1794877000000-AdminAccountLifecycleAndAudit.ts` | User status fields/check/index and content-free admin audit table | Depends on `user`; admin audit uses RLS without client policies. |
| `1794878000000-EnforceBackendOnlyDataAccess.ts` | Enables RLS/revokes `PUBLIC`, `anon`, `authenticated` across application tables | Depends on all earlier listed tables and TypeORM's migrations table; no policies are created. Its `down` intentionally refuses rollback. |

The source timestamps provide TypeORM ordering, not independent proof that the chain is safe for a given target. Earlier AI.2B.2 catalog inspection found zero relations in `public`, no `public.migrations`, and no app records. That observation must be repeated as read-only preflight after environment approval; never infer a fresh database from an absent registry alone.

## Proposed additive vector migration

**File owner:** backend TypeORM, with a new timestamp later than the existing chain after reconciliation. Do not add Alembic or Supabase CLI migrations for these application objects. The extension, relation, grants/policies, and migration bookkeeping must be versioned as one reviewed TypeORM release plan.

Logical proposal (not executable SQL):

1. Confirm the approved extension version is available, then install `vector` into Supabase's `extensions` schema using the exact supported TypeORM migration mechanism. The observed server reports it available but not installed. Supabase and upstream docs show schema-qualified `extensions.vector(384)`; confirm current platform behavior in the approved environment first.
2. Create one additive table, e.g. `public.legal_source_chunk_embedding`, with `id`, `legal_source_chunk_id UUID NOT NULL`, `embedding extensions.vector(384) NOT NULL`, `model_id`, immutable `model_revision`, `model_config_checksum`, preprocessing/chunker versions, dimension, document/chunk checksums, eligibility snapshot/provenance, and created/superseded timestamps or status.
3. Add FK from `legal_source_chunk_id` to existing `public.legal_source_chunk(id)` with a deliberate retention policy. Do not recreate `legal_source`, `legal_source_chunk`, user, or case tables. Resolve document and passage identifiers through the canonical chunk/source relationship unless a separately justified, FK-consistent denormalization is needed.
4. Add checks for `dimension = 384`, supported model contract, 64-character lower-case SHA-256 digests, and valid eligibility/status values. Use a uniqueness key such as `(legal_source_chunk_id, model_id, model_revision, preprocessing_version, chunk_checksum)` to support idempotent inserts and version separation. Preserve historical model revisions; do not overwrite embeddings when model configuration changes.
5. Add B-tree indexes for chunk/model/revision lookup and eligibility filtering. Add a cosine HNSW index only after isolated tests confirm the intended operators, extension version, RLS filtering strategy, and data-volume need. A 384-dimensional `vector` is within the documented indexed `vector` limit; the connected DB cannot confirm the actual type until extension installation.
6. Keep legal text in the canonical source/chunk table; store identifiers/checksums in the embedding table. Eligibility requires the source to be verified, legal review approved, and RAG eligibility true. Writes must derive this from trusted NestJS source metadata, not from AI Engine input alone.
7. Enable RLS on the new table and grant no direct access to browser roles. Define an explicit policy for the non-bypass Nest runtime and optional AI role before deployment. Do not disable RLS or use `BYPASSRLS` to make persistence work.

## Compatibility and unresolved design checks

- AI Engine's current `EmbeddingRecord` contract requires document, passage, chunk IDs; model ID/revision/config checksum; 384-dimension embedding; pipeline versions; normalized finite values; document/chunk checksums; verified/approved/eligible provenance; and creation timestamp. Decide which are canonical joins vs persisted columns and enforce referential integrity without duplication drift.
- Current TypeORM source imports `LegalSourceChunk`, but there is no vector entity/adapter. Confirm whether the pinned TypeORM version maps pgvector natively; otherwise use a reviewed custom column/query mapping and round-trip tests.
- Existing migrations rely on RLS bypass and do not define policies. A non-bypass runtime migration needs a forward policy/grant design first.
- Extension installation permission, schema ownership, `search_path`, operator class, TypeORM transaction mode, HNSW index build resource limits, and Supabase platform constraints must be confirmed in an isolated environment.
- Source content is legally sensitive. Use synthetic non-legal fixture text until corpus approval; do not generate or persist production corpus embeddings during schema testing.

## Review gate

Do not implement or execute until (a) owner environment and schema authorization fields are complete, (b) the nine local migrations and live schema are reconciled, (c) role/RLS design is approved, and (d) this additive migration passes an isolated PostgreSQL 17/Supabase-compatible rehearsal. No destructive rollback should be part of routine deployment.
