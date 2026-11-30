# AI.3D — v1 metadata persistence design

**Design only.** No TypeORM entity or migration was added. This proposal needs engineering, security, data, and legal review before implementation.

## Current schema boundary

`LegalSource` is a mutable row with title/type/domain/jurisdiction/language/version/URL, `inForce`, dates and basic verification state. `LegalSourceChunk` has source ID, reference, content, index and language; it has no version/hash/review provenance. `LegalChunkEmbedding` has model configuration and chunk text checksum but no source-version/hash FK. The importer upserts by title/type/version and deletes/replaces chunks; the embedding FK uses `ON DELETE RESTRICT`, so replacement can fail when embeddings exist. These rows cannot establish `legal-document-metadata/v1` eligibility.

## Minimal additive relational model

Use the existing `legal_source` row as the legacy document-version row during a staged transition. Add a version record per immutable source file and bind it to exactly one existing source row. A future version creates a new `legal_source` row and new `legal_source_version` row; old source/chunk/embedding rows remain available for audit and are never overwritten by the importer.

### `legal_source_version`

- `id uuid PK`; `legal_source_id uuid NOT NULL UNIQUE FK legal_source(id) ON DELETE RESTRICT`.
- `metadata_contract_version` (`legal-document-metadata/v1`); stable `source_identifier`; `document_version`; `source_sha256`; `original_filename`; `issuing_institution`; `official_source_url`; `acquisition_date`.
- Snapshot `jurisdiction`, `document_type`, `publication_date`, `effective_date`, `repeal_date`, `legal_status`, `consolidation_status`, extraction/OCR/segmentation status, language and page count. These repeat a subset of legacy display columns intentionally: the review applies to an immutable version, not to mutable current display metadata.
- Unique `(source_identifier, source_sha256)` and unique `(source_identifier, document_version)` after collision/backfill review. Hash format check, controlled-value checks, non-empty identifier/version and sensible date/page constraints.
- Legacy rows without a verified version record remain ineligible; no approval is backfilled from `inForce`, old `verificationStatus`, URL, or imports.

### Append-only review decisions and evidence

- `legal_source_review_decision`: UUID PK, `source_version_id` FK `ON DELETE RESTRICT`, decision kind (`provenance`, `legal_applicability`, `ocr`, `extraction`, `chunk`, `relationship_effect`, `rag_eligibility`), status, decision contract version, reviewer reference, timestamp, subject SHA-256, rejection reason, and creation time.
- `legal_source_review_evidence`: UUID PK, decision FK `ON DELETE RESTRICT`, evidence kind/reference, optional subject SHA-256, and creation time. Keep evidence separate so a decision can have multiple references without opaque JSON-only integrity.
- Decisions are immutable; correction or revocation appends a later decision. The current eligibility view selects the latest explicit eligibility decision for the exact source version/hash and requires all referenced source/legal/extraction/chunk decisions approved and hash-bound. Missing, unknown, rejected, superseded, or unsupported version means false.
- Do not add a mutable `rag_eligible=true` column as an independent approval path. If a denormalized boolean is added for query speed, constrain it to a reviewed, transactionally maintained projection and retain the decision rows as authority.

### Relationships, chunks and embeddings

- `legal_source_version_relationship`: source-version FK, related-version FK, controlled relationship type, and FK to an approved relationship-effect review decision. Preserve original acts and amendments as separate versions; do not rewrite/consolidate PDFs.
- Add nullable `source_version_id` to `legal_source_chunk` referencing `legal_source_version(id) ON DELETE RESTRICT`, plus `source_sha256`, `document_version`, `page_start`, `page_end`, extraction method, `text_sha256`, and a chunk-review decision FK. Null means legacy/unreviewed and cannot be retrieved. New source versions create new parent `legal_source` rows, avoiding the legacy `(source-id, reference)` collision across versions.
- Add `source_version_id` and `source_sha256` to `legal_chunk_embeddings`, preserving existing `chunk_checksum`, model revision, preprocessing and chunker versions. Require exact chunk/version/hash/text-checksum equality in retrieval joins. Keep current `ON DELETE RESTRICT`; no old embedding is silently reassigned.
- Add FKs with `RESTRICT` to preserve evidence and history. Index version by source/hash/status; decisions by `(source_version_id, decision_kind, created_at DESC)`; chunks by `(source_version_id, chunk_review_decision_id)`; embeddings by `(source_version_id, source_sha256, model_revision, preprocessing_version, chunker_version, chunk_id)` and the exact unique configuration after query-plan review.

## RLS, deployment and compatibility

Enable RLS and revoke `PUBLIC`, `anon`, and `authenticated` on every new private table, consistent with existing backend-owned tables. Establish explicit least-privilege grants for NestJS write/read and FastAPI read-only access. Existing documentation says the TypeORM `postgres` role bypasses RLS; RLS alone is not an effective boundary for that identity. Approve and verify a dedicated runtime role before granting AI Engine access. No policy or grant is presumed sufficient without effective-privilege testing.

Roll out additively: new tables/nullable links; code that treats absent metadata as ineligible; version-aware importer and append-only review writer; conservative legacy backfill to pending/false; isolated schema/constraint/query-plan tests; then enable private retrieval reads. Maintain old NestJS readers during the transition. Update FastAPI's required-column preflight and SQL only against the approved schema shape; its current expected column names do not map one-to-one to this normalized model.

Rollback should disable new reads/writes and retain version, review and evidence rows. A down migration that drops them is not an acceptable default. Use forward repair or a separately approved archival/data-loss plan. Test backup/restore and migration ordering on an isolated database before any deployment.

## Required human decisions

Legal reviewers decide evidence sufficiency, reviewer authority, current-law/supersession effect, consolidation rules, approval revocation and copyright/redistribution. Security/data owners decide role separation, RLS/grants, evidence retention, identity linkage and audit access. Engineering approves importer semantics, table ownership, query predicates/indexes, backfill, compatibility and rollback. None is approved by this design; no source becomes eligible through schema work.
