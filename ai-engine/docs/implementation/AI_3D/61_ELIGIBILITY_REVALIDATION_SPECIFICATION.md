# AI.3D — Eligibility revalidation specification

## Invariant implemented

`RetrievalEligibilityService` treats the full FastAPI response as untrusted. It collects IDs across dense, lexical and hybrid rankings; asks the authoritative lookup for the unique IDs; rejects missing/duplicate snapshots; then checks every passage. One invalid candidate rejects the response; it is never silently dropped and never converted into a partially trusted result.

A passage is usable only if the lookup proves:

- Parent source exists and has metadata plus an explicit eligibility decision.
- Supported `legal-document-metadata/v1`, verified provenance, exact lowercase source SHA-256 and matching hash-bound approval evidence.
- Explicit eligible decision and all legal/extraction/OCR/chunk gates required by `isRagEligibleMetadataV1` are approved; legal status is in force, not pending/rejected/repealed/superseded.
- Publication/effective dates are not after request `as_of`; repeal is null or strictly after `as_of`; source verification, legal/extraction/chunk/relationship/OCR and eligibility decisions were recorded no later than `as_of`.
- Chunk source identifier/hash/version equals the parent; chunk review is approved with evidence bound to the same hash; chunk and source IDs match the candidate IDs.
- Embedding chunk ID, source hash, document version and text checksum match the reviewed chunk; returned embedding model and revision match the authoritative embedding record.
- Returned title/type/status/language/article reference/page range match metadata; SHA-256 of passage content equals the approved chunk text checksum.

Any lookup error or malformed/missing field fails closed with a generic 502 and no chunk IDs, metadata, SQL, credentials, or provider detail in the error. The service has no approval or write method.

## Tests

Synthetic tests cover accepted matching source/chunk/embedding, missing parent, missing eligibility decision, invalid hash, changed source version, repealed/pending/rejected source, unreviewed chunk, stale embedding, unsupported metadata contract, unknown chunk ID, source ID mismatch, stale text, passage version mismatch, future publication/effect date, approval timestamp after as_of, and repeal boundary. Synthetic fixtures are explicitly non-legal and do not approve sources.

## Persistence limitation

The `RetrievalEligibilityLookup` is an interface only. No TypeORM adapter exists because current entities do not store the required record. `RetrievalIntegrationService` is not registered or called from public routes. Therefore negative mechanics are unit-tested, but persisted eligibility and a live NestJS-to-FastAPI retrieval are **not** yet demonstrated. The response is safe only when the missing authoritative adapter is implemented against the approved schema.
