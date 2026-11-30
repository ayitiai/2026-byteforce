# AI.3E — v1 metadata persistence model

**Recommendation: additive, version-per-source-row model; design only.** No entity, migration, database write, or legal record was created.

## Core modeling decision

Treat each `legal_source` row as one immutable document version in the new workflow. Add a stable `sourceIdentifier` and lowercase `sourceSha256`; keep the existing `version`, title, source type, jurisdiction, official URL and publication/effective/repeal date columns as the v1 version fields rather than duplicating them in a parallel 1:1 version table. A new file hash/version inserts a new `legal_source` row with a new ID; it never edits an approved row or replaces its chunks. Enforce unique `(sourceIdentifier, version, sourceSha256)` after legacy collision analysis. Legacy rows with missing hash/identifier/reviews are pending and ineligible.

This refines the earlier AI.3D one-to-one `legal_source_version` table sketch: the existing source row already owns title/type/jurisdiction/version and the chunks point to it, so duplicating these values in a parallel row risks competing sources of truth. If reviewers decide a separate stable identity table is required, make that an explicit schema alternative and migrate readers intentionally rather than retaining two mutable copies.

Increase the version length to the v1 contract limit (200) only after checking all legacy values and callers. Add issuing institution, original filename, acquisition date, metadata contract version, explicit provenance status, legal applicability status, consolidation status, extraction/OCR/segmentation statuses, page count and language detail. `publishedAt`, `effectiveFrom`, `repealedAt`, title/type/jurisdiction/official URL map to existing source columns. Do not persist an additional `ragEligible` boolean as sole authority. `inForce` and `verificationStatus` remain legacy compatibility fields only; v1 reads use explicit legal/provenance decisions. Any interim projection must be transactionally derived and never writable independently.

## Normalized decision and evidence tables

### `legal_source_review_decision`

- UUID primary key; FK `source_id -> legal_source(id) ON DELETE RESTRICT`.
- Optional `chunk_id`; when present, it must refer to a chunk whose `source-id` is this `source_id` (use a composite FK backed by a unique `(id, source-id)` constraint or an equivalent normalized chunk-version table).
- Controlled `decision_kind`: provenance verification, legal applicability, extraction, OCR, chunk review, relationship legal effect, eligibility.
- Controlled status (`pending`, `approved`, `rejected`, plus explicitly defined revoked/hold semantics if legal policy requires them); `metadata_contract_version`; exact `subject_sha256`; reviewer identity reference; recorded timestamp; rejection/revocation reason; monotonic decision revision.
- Check constraints for kind/subject consistency, valid hash, allowed status, required reviewer/time/evidence for completed decisions, required reason on rejection, and eligibility consistency. The latest event is selected by revision under a transaction that locks the source/decision subject; timestamps alone are not a safe tie-breaker.

### `legal_source_review_evidence`

- UUID primary key; FK to one decision with `ON DELETE RESTRICT`; evidence kind, reference/URI, optional `subject_sha256`, and creation time.
- Enforce non-empty references and valid lowercase hash when present. Keep references and hashes; do not duplicate legal PDFs or sensitive full documents in JSONB.
- A decision requires one or more evidence rows when approved/rejected. DB constraints can validate presence/hash shape but cannot prove evidence authenticity or reviewer competence.

### `legal_source_version_relationship`

- UUID primary key; `source_id` and `related_source_id` FKs to immutable source-version rows with `ON DELETE RESTRICT`; controlled relationship; FK to the specific approved relationship-effect decision.
- Reject self-links and duplicate `(source_id, related_source_id, relationship)`; detect cycles/contradictions in service validation and legal review. Store acts as separate immutable source versions; do not consolidate or modify original PDFs.

## Chunk and embedding fields

The existing source FK already binds a chunk to the source row/version. Extend `legal_source_chunk` with `pageStart`, `pageEnd`, `extractionMethod`, lowercase `textSha256`, and the chunk-review decision reference. Existing `reference` is the article/citation reference, and existing language/content remain. Null provenance/review on legacy chunks means ineligible. Preserve `chunkIndex` only as an ordering hint, not legal provenance.

Extend embedding records with source hash (or require it through a strict parent join), source/version identity and explicit `embeddingCreatedAt` if `created_at` is retained as that field. Existing model identifier/revision/dimension/vector/checksum/normalization/preprocessing/chunker/timestamp already cover much of the contract. Resolve checksum ambiguity: `chunkChecksum` must equal SHA-256 of the exact chunk content, and all get/search queries must bind it to the current chunk/version. Keep stale rows for audit and derive availability from exact joins. If an `embeddingStatus` is desired for operational diagnostics, treat it as a non-authoritative derived view (ready/stale/failed), not a switch that can override freshness.

## Integrity, indexes and transitions

- Preserve UUID PKs and current source/chunk/embedding FK paths where feasible. Change source/chunk delete behavior to `RESTRICT` for versioned rows; existing source-to-chunk `CASCADE` must be handled in an additive, reviewed transition and old importer must stop deleting reviewed children.
- Add checks for SHA-256, positive page ranges/count, metadata/status enumerations, reviewer/audit-field combinations, decision version, and date formats. Keep controlled fields as varchar+CHECK where evolving values are expected; retain existing PostgreSQL enum for `sourceType` unless a separate compatibility review approves alteration.
- Index `(sourceIdentifier, sourceSha256)`, source status/jurisdiction/type as justified by query plans, review decisions by `(source_id, decision_kind, decision_revision DESC)`, relationship edges, chunk by `(source-id, chunk-review decision)`, embeddings by chunk/model/revision/config/checksum. Add unique indexes only after checking existing duplicates.
- Preserve current backend API and reads while new fields are nullable; every v1 eligibility query requires non-null hash/contract/approved decisions. Backfill all old rows to pending/unreviewed, never approved.

## JSONB policy

Use relational rows for source versions, decisions, evidence references, relationships, chunks and embedding identity. Evidence lists and amendment graphs need individual FKs, hash checks, indexes and append-only audit; storing them only in JSONB would weaken integrity. JSONB is suitable only for bounded, non-authoritative provider diagnostics or future variable UI metadata, not for approvals or core legal states.

## Human decisions still required

Approve stable source identity rules, version-label semantics, reviewer eligibility and revocation model, controlled status vocabularies, official evidence rules, reviewer identity retention, legal relationship/cycle semantics, legacy projection/backfill, and embedding invalidation/retention. This design grants no legal or operational approval.
