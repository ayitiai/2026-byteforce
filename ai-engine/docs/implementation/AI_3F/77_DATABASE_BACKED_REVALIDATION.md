# AI.3F — Database-backed revalidation plan

## Authority mapping

The existing `RetrievalIntegrationService` sequence is request validation → private FastAPI client → strict v1 response parsing → `RetrievalEligibilityService.revalidate`. Revalidation accepts an abstract lookup, but no TypeORM adapter supplies persisted rows. The future adapter must provide source/version, exact file hash, provenance and legal decisions/evidence, chunk provenance/review, and exact embedding identity/freshness from NestJS-owned persistence.

FastAPI's passage title/status/hash/version/IDs, rankings, counts and embedding details are untrusted candidate claims. NestJS compares them to database values; FastAPI cannot set decisions or be used as an approval source.

## Acceptance scenarios after persistence approval

Positive synthetic path:

- Insert a marked synthetic source-version fixture, append approved hash-bound synthetic provenance/legal/extraction/chunk/eligibility decisions, a synthetic chunk, and an embedding for the exact chunk/source hash/version/text hash/model config.
- Mock/serve a matching FastAPI v1 candidate; assert all returned passages match the persisted snapshot and the composed service returns it.

Negative cases:

- Missing source, decision, evidence, chunk or embedding.
- Hash mismatch, invalid hash, changed source/document version, unsupported schema/contract.
- Pending/rejected/revoked/conflicting legal or eligibility decision; future effective/publication date; repeal boundary.
- Chunk from another source, unreviewed chunk, page/article/language mismatch or changed chunk text.
- Embedding with wrong source version/hash, checksum, model/revision or unsupported configuration.
- Unknown chunk ID or FastAPI claims a different document ID/status/title/hash.
- Database read failure, duplicate decision revision, concurrent revoke while candidates are being read.

Every negative case must reject by default. Synthetic approvals must be visibly labelled as test-only data and cannot be imported to a real corpus.

## Current evidence and limitation

AI.3D provides unit tests for the pure revalidator using typed synthetic snapshots, but those snapshots are in-memory and not database-backed. AI.3F did not run a database test or create any source/reviewer data. Therefore no persisted eligibility or local RLS result is claimed. These test scenarios are design artifacts only until the schema is explicitly approved and an isolated database operation is separately authorized.
