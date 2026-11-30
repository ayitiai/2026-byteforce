# AI.3E — TypeORM compatibility review

## Assessment

The proposed relational model is representable with the repository's TypeORM patterns (`@Entity`, UUID primary keys, `@ManyToOne`, `@JoinColumn`, `@Unique`, `@Index`, `@Check`, timestamps and `DataSource` transactions). Existing vector entity proves schema-qualified pgvector mapping is already used. This is a design-level compatibility assessment only: no entities were added, no metadata was bootstrapped against PostgreSQL, and no migration was generated or executed.

## Compatibility decisions

- **Source row as version:** retain `legal_source.id` as the version-specific parent ID and add a stable source identifier plus exact hash/contract/provenance columns. A future file version is a new row, preserving existing FK shape. Existing title/type/domain/jurisdiction/version/URL/publication/effective/repeal columns remain the primary copies; do not create a second one-to-one version table duplicating them.
- **Reviews/evidence:** use dedicated relational entities with source/chunk FKs and restrictive deletes. Review decisions/evidence are append-only; service methods expose create/read, not update/delete. Use varchar plus CHECK constraints for review/status vocabularies so adding reviewed states does not require PostgreSQL enum type migrations.
- **Relationships:** dedicated self-referencing source-version edge table with two FKs and a decision FK. Avoid storing amendment graphs in JSONB. Application validation must also detect cycles and inconsistent reciprocal edges.
- **Chunks:** current source FK points to the version row already. Add provenance columns and a decision FK, but change `source-id` delete from `CASCADE` to `RESTRICT` only after importer changes and existing embedding FK dependencies are reviewed. Existing unique `(source-id, reference)` is compatible when each source row is an immutable version.
- **Embeddings:** retain current vector/config/checksum columns; add source version/hash linkage or enforce a strict parent join. `created_at` already supplies creation time. Exact checksum must be included in repository predicates because it participates in uniqueness; current `getByChunk` filters model/revision/preprocessing/chunker but not checksum and uses `LIMIT 1`.
- **Enums:** `LegalSourceType` and jurisdiction enums already exist. Reuse them. Use CHECK-constrained varchar for legal status, review status, relationship type, extraction/OCR state and decision type. Map nullable legacy fields to pending/ineligible; do not change existing enums as a shortcut.
- **JSONB:** no JSONB for authoritative reviews, evidence, relationships or eligibility. Existing `LegalAnalysis.sources` JSONB remains an answer snapshot, not a substitute.

## Migration ordering and backward compatibility (proposal only)

1. Preflight duplicates, source/version collisions, chunk references, embedding FK constraints, role ownership, effective grants and RLS in an isolated DB.
2. Add nullable source hash/identity/contract columns and new decision/evidence/relationship structures with RLS/revokes; add indexes concurrently where supported and operationally approved.
3. Deploy readers that fail closed on legacy nulls; do not enable RAG based on old data.
4. Deploy append-only review/version-aware import writes. Ensure a new source version inserts new source and chunk rows; stop deleting/replacing reviewed chunks.
5. Backfill legacy records only to unknown/pending and eligibility false; validate checks/indexes; then update FastAPI SQL to join the authoritative decision model.

Maintain compatibility for existing public search/citation readers during rollout, but do not let the legacy `inForce` path become an AI retrieval authorization bypass. `synchronize` is already false; preserve it.

## Rollback and operational risks

The RLS hardening migration intentionally refuses automatic down; this is a strong precedent. Dropping review/evidence rows or source versions in a `down` can destroy audit. Prefer an additive forward repair or disabling the new read path while retaining all decision data. Any rollback that drops data needs explicit approval, verified backups and restoration rehearsal. Large-table indexes, validation locks and import backfill duration need measured isolated tests.

Outstanding demonstration: TypeORM metadata/bootstrap against actual supported DB/extension versions, entity/migration equivalence, FK/index/check behavior, query plans, insert/update transaction behavior, RLS and grant denial, and rollback rehearsal. None was run because this phase forbids database connections and migrations.
