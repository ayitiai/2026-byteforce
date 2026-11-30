# AI.3F — Metadata lookup adapter plan

**Status: planned only.** The AI.3D `RetrievalEligibilityLookup` interface exists, but a TypeORM implementation cannot be built safely until schema approval and persistence exist.

## Candidate query design

After approval, implement a `LegalSourceRetrievalMetadataRepository` in NestJS. For all unique candidate chunk UUIDs, perform a bounded batch lookup in one read-only consistent transaction/snapshot:

1. Join chunk ID to its `source-id` parent source-version row.
2. Select source identity/hash/version/contract, explicit legal/provenance/extraction/OCR/segmentation values and relevant dates.
3. Select the latest decision revision for each required kind and exact source hash/contract; fetch linked evidence references and subject hashes.
4. Select chunk page/reference/language/extraction method/text hash and latest chunk review/evidence.
5. Select embedding record constrained to the exact chunk, source version/hash, chunk checksum, model/revision and processing configuration.
6. Map a complete authoritative snapshot to `RetrievalEligibilitySnapshot`; return missing parents or incomplete decisions as explicit missing data so the AI.3D revalidator rejects them.

Do not infer approval from the passage, FastAPI eligibility count, legacy `inForce`, `verificationStatus`, title, source URL or existence of an embedding. Do not return sensitive reviewer evidence content; revalidator needs only decision state, reviewer reference, timestamps, and evidence/hash references.

## Failure policy

- Missing source, decision, evidence, chunk or current embedding: reject.
- Duplicate/conflicting latest decisions, revision gap, unsupported metadata contract, wrong hash, parent mismatch or contradictory review state: reject and raise a generic internal trust-boundary error.
- Database timeout/query failure: fail closed; do not return raw SQL or credentials.
- Unknown FastAPI chunk ID or candidate from an ineligible source: reject the complete candidate response as AI.3D currently specifies.
- Any adapter mapping/type error: reject; no partial defaults to approved.

## Required verification after approval

Use a new disposable local PostgreSQL instance/database with no remote credentials or outbound network. Seed only synthetic non-legal fixtures. Verify one fully synthetic eligible record maps correctly and each absent/stale/conflicting source, decision, evidence, chunk or embedding maps to rejection. Verify query count stays bounded for 1 and many candidate IDs, reads are transactionally consistent, and FastAPI cannot write decision tables.

No adapter, query, fixture, database connection, or schema object was created in AI.3F because the Phase 0 approval gate failed.
