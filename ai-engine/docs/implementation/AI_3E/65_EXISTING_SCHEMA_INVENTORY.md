# AI.3E — Existing schema inventory

**Read-only source inventory.** Inspected TypeORM entities under `backend/src`, actual migration classes under `backend/src/migrations`, relevant repositories/importers, auth/admin code, AI.3B/C/D reports, and FastAPI metadata/retrieval models. No database, `.env`, or deployed service was opened.

## Legal source and retrieval structures

| Actual structure | Fields / constraints present | Missing for authoritative v1 eligibility |
|---|---|---|
| `LegalSource` / `public.legal_source` | UUID id; title; PostgreSQL enum source type; domain enum; Haiti jurisdiction enum; language; nullable version (varchar 50); official URL; mutable `inForce` default true; publication/effective/repeal dates; `verifiedAt`, `verifiedBy`, string `verificationStatus` default pending; created/update timestamps. Indexes on domain, inForce, createdAt. | Stable source identifier; exact file SHA-256, original filename, issuing institution, acquisition date; separate provenance/legal applicability decisions/evidence; contract version; amendment/supersession/consolidation; extraction/OCR/page/segmentation review; explicit eligibility decision. |
| `LegalSourceChunk` / `public.legal_source_chunk` | UUID id; `source-id` FK to source with `ON DELETE CASCADE`; unique `(source-id, reference)`; reference (varchar 100), content text, chunk index, language, createdAt; source FK index; generated French `searchVector` and GIN index from migration. | Parent source hash/version snapshot; page range; extraction method; text SHA-256; language review; chunk review decision, reviewer, timestamp, evidence; immutable version semantics. |
| `LegalChunkEmbedding` / `public.legal_chunk_embeddings` | UUID id; chunk UUID FK `ON DELETE RESTRICT`; pgvector 384; model/revision; dimension check 384; L2 normalization check; preprocessing and chunker versions; lowercase SHA-256 `chunk_checksum`; created/updated timestamps; uniqueness on chunk/model/revision/preprocessing/chunker/checksum; chunk/model index. | Parent source version/hash binding and explicit immutable freshness decision/status. Freshness can be derived from exact source/chunk/model/checksum joins; do not add an independently mutable “fresh” flag without a clear state machine. |
| `LegalSourceImportService` + `CorpusFile` | Strict `juripredict-corpus/v1` import input includes title/type/domain/language/version/URL/inForce/dates/chunks. It identifies a source by title/type/HT/version, updates existing rows, deletes and replaces chunks transactionally. `inForce` is false if omitted. | Hash-bound identity and append-only version import. Replacement can erase reviewed chunk identity and is blocked by embedding `RESTRICT`; this importer is not a safe approved-v1 persistence path. |
| `LegalSourceChunkRepository` | FTS query joins source/chunk and gates legacy `inForce`, `verificationStatus='validated'`, jurisdiction/date filters; no v1 hash/review decisions. | v1 source and chunk decision joins, exact version and embedding checks. |
| `LegalChunkEmbeddingRepository` | Exact vector search by model/revision/preprocessing/chunker. Lookup `getByChunk` omits `chunkChecksum` in its predicate despite checksum participating in uniqueness; `LIMIT 1` can choose among multiple checksums. | Exact checksum and parent-version join in all lookups/search; stale rows retained but excluded deterministically. |

## Other actual entities

The repository also has `UserEntity`, `RoleEntity`, and `UserRole`; `LegalCase` and `LegalCaseRevision`; `LegalAnalysis` and `LegalActionStep`; and `AdminAuditLog`. They are not source-version metadata records. LegalAnalysis stores answer source summaries and optional information as JSONB; these are analysis snapshots, not authoritative source eligibility or approval decisions. `AdminAuditLog` records actor/action/resource/time without legal decision evidence or a source hash.

There are **no TypeORM entities** for legal source versions as a distinct immutable record, source review decisions/evidence, reviewer attestations, amendment relationships, chunk provenance, or embedding freshness decisions. The v1 TypeScript metadata interface/helper and Python Pydantic model are contracts/validation code only.

## Actual migrations and security assumptions

Ten TypeORM migration classes exist:

1. `1794847931041-InitialLegalCaseModel`: users/roles/cases/revisions and FK/indexes.
2. `1794859226830-SecurePublicSchemaRLS`: RLS and anon/authenticated revoke for its listed core tables; its `down` grants client roles and disables RLS.
3. `1794871317453-KnowledgeBaseModel`: legal source/chunk tables, legacy enums/indexes/FKs, initial RLS/revokes.
4. `1794873886182-LegalSourceFullTextSearch`: generated `searchVector` and GIN index.
5. `1794875000000-LegalSourceVerificationMetadata`: adds basic verifier/time/status columns.
6. `1794876000000-LegalAnalysisPersistence`: analysis/action tables, checks, indexes, RLS/revokes.
7. `1794876500000-LegalAnalysisOwnerCaseIntegrity`: owner+case composite uniqueness/FK.
8. `1794877000000-AdminAccountLifecycleAndAudit`: user lifecycle, admin audit table, RLS/revokes.
9. `1794878000000-EnforceBackendOnlyDataAccess`: RLS and `PUBLIC`, anon, authenticated revokes across 11 tables; `down` deliberately refuses automatic rollback.
10. `1794879000000-LegalChunkEmbeddings`: pgvector table, integrity constraints, RLS and client-role revokes.

Migration specs are unit tests of migration statements, not live-schema evidence. No migration history or physical database state was inspected in this phase.

RLS is deny-by-default for client roles in the inspected migrations, without permissive policies. Existing AI.2B documentation identifies the backend TypeORM `postgres` role as `BYPASSRLS`; current connection configuration is environment-based. This inventory does not validate live effective grants or a deployed identity. A database role with bypass does not become least-privilege because a new table enables RLS.

## Overlapping representations

- `LegalSource` and `CorpusSourceDraft` duplicate title/type/domain/jurisdiction/language/version/URL/in-force/date fields at storage and import boundaries.
- NestJS `LegalDocumentMetadataV1` and FastAPI `LegalDocumentMetadataV1` mirror a proposed full contract, but no entity persists it. NestJS helper checks only some runtime invariants.
- Retrieval SQL uses additional expected column names (`sourceVerificationStatus`, `legalApplicabilityStatus`, `ragEligible`, extraction/chunk review fields) not present in the listed TypeORM entities/migrations. Those are not evidence of persisted fields.
- LegalAnalysis JSONB `sources`, public citation DTOs, and admin legal-source summaries carry display/provenance snapshots, but none is a versioned legal decision source of truth.
- Legacy `inForce` and verification fields overlap semantically with v1 legal/provenance statuses but are not equivalent. Do not backfill legal approvals from them.

**Conclusion:** current schema is insufficient for authoritative v1 eligibility persistence; no source is eligible on the basis of these structures.
