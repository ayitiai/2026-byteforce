# AI.3B — Additive schema migration proposal (not executable)

This document is a design proposal only. No TypeORM migration file was created or run, and no database was contacted. It depends on the existing legal-source/chunk and embedding tables from earlier migrations.

## Proposed additions

1. Source-version identity: stable `source_identifier`, `document_version`, `source_sha256`, original filename, issuing institution, acquisition timestamp and technical provenance evidence. Enforce uniqueness on `(source_identifier, source_sha256)`; do not use title as identity.
2. Applicability: explicit legal status, effective/publication/repeal dates, consolidation state, and append-only amendment/supersession relationship rows with separately reviewed legal effect.
3. Quality and decisions: extraction/OCR/segmentation statuses; page count and language; append-only review decisions/evidence with reviewer, timestamp, decision, reason and subject hash. Eligibility is explicit and constrained to false unless all required gates are approved.
4. Chunk additions: source-version FK, page start/end, extraction method, text SHA-256, language and chunk-review decision. Preserve existing chunk IDs where safe; new source versions create new chunks rather than replacing old ones.
5. Embedding provenance: retain dimension/model/revision and checksum fields; bind each embedding to the exact source version and chunk checksum. Existing FK restrict behavior is useful for preservation but requires stale-version filtering.

## Constraints and operations

- Use CHECK constraints for valid hash formats, enumerated statuses, valid date/page ranges, audit fields, and `rag_eligible` decision consistency. Use unique indexes for source-version identity and lookup indexes for status/hash/FKs.
- Backfill legacy rows conservatively: pending provenance/legal/extraction/chunk review and `rag_eligible=false`; do not infer approval from `inForce`, URLs, or migration history. Consider changing the legacy `inForce` default to false only after application compatibility review.
- Preserve RLS and explicit revocation of `PUBLIC`, `anon`, and `authenticated` on private corpus/review tables. Give only a dedicated backend service role the minimum necessary access. The existing `postgres` application connection's BYPASSRLS behavior must be addressed in a separate credential/role plan.
- Make corpus writes version-aware and transactional. Do not delete/reinsert reviewed chunks or overwrite historical source metadata. New hashes or text checksums invalidate retrieval eligibility until review and embeddings are regenerated.
- Deploy additively in dependency order; validate existing rows and application compatibility before any constraint validation. Rollback must not silently drop review evidence or historical versions; down-migration/data-loss behavior needs explicit review.

## Required review before implementation

Confirm field ownership and retention, legal-review evidence format, reviewer identity policy, application service-role grants/RLS, backfill semantics, importer versioning, embedding invalidation, and a tested backup/recovery plan. Then prepare and review a separate TypeORM migration against an isolated database. Nothing here authorizes remote execution.
