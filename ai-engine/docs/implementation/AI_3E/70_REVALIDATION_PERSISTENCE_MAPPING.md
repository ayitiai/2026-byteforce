# AI.3E — Revalidation to persistence mapping

## AI.3D input contract

`RetrievalEligibilityService` accepts a `RetrievalEligibilityLookup` and expects, for each returned chunk ID:

- `sourceId`, `parentExists`;
- `sourceMetadata` (provenance, applicability, extraction and contract version);
- explicit eligibility decision;
- chunk provenance including source/version/hash, page/article/language, extraction method, text checksum and chunk review;
- embedding provenance including chunk/source/version/checksum/model/revision.

The integration is wired as `request validation -> InternalRetrievalClient -> strict v1 response validation -> lookup -> eligibility revalidation`. The client and service are not registered or publicly routed. The lookup is an interface only.

## Proposed authoritative mapping

| Revalidator value | Proposed persisted source | Must not be trusted from FastAPI |
|---|---|---|
| `parentExists`, `sourceId` | `legal_source.id` (one immutable source-version row); lookup by returned `document_id` and joined source ID | FastAPI `document_id` is only a candidate selector. |
| `sourceMetadata.provenance` | `legal_source` stable identifier, version, exact source hash, filename/institution/URL/acquisition, provenance state; current hash-bound provenance decision and evidence child rows | Returned title/hash/version/status alone. |
| `sourceMetadata.applicability` | Existing source type/jurisdiction/title/dates where canonical; new explicit legal status/consolidation; latest legal applicability decision and relationship edges/effect decisions | Passage legal status, title/type, or retrieval count. |
| `sourceMetadata.extraction` | Source extraction/OCR/segmentation/language/page fields plus source review decisions; exact OCR/extraction decisions and evidence | FastAPI’s null/non-null passage fields or successful embedding. |
| `eligibility` | Latest explicit eligibility decision for source ID + exact hash + supported metadata contract, with reviewer, time, reason and hash-bound evidence | Any FastAPI-supplied approval field (the response contract has none). |
| `chunk` | `legal_source_chunk` identified by chunk UUID and source FK; page/reference/language/content + new method/hash fields and latest chunk decision/evidence | Engine chunk ID/content/article/page are candidate claims only. Nest hashes returned content and matches authoritative chunk checksum/source. |
| `embedding` | `legal_chunk_embeddings` exact chunk/version/hash/checksum/model/revision/config record and `created_at`; freshness derives from those joins | Engine embedding model/revision is compared, never accepted alone. |
| `as_of` | Validated NestJS request date applied against authoritative publication/effective/repeal dates and decision state | Engine’s eligibility counts/timings. |

## Lookup algorithm after approved persistence exists

1. Strictly validate the FastAPI response, then collect unique UUID chunk IDs from all rankings.
2. In one read-only, consistent database snapshot, fetch chunk rows by exact ID and join parent `legal_source`, latest current decision revisions for exact hash/contract, evidence hashes, relationship decisions, and exact current embedding configuration/checksum. Do not issue a second query per chunk.
3. Missing source/metadata/decision, wrong parent/version/hash, duplicate IDs, unsupported contract, unknown enum, rejected/pending review, stale checksum/model, or date failure produces no usable response. Any database error fails closed.
4. Compare each candidate’s `document_id`, chunk ID, source hash, version, legal status, title/type, article, language/page range, returned text SHA-256, embedding model/revision with the fetched records. Reject the whole response on one mismatch.
5. Return candidates only after all checks pass. Never persist an approval based on retrieval output.

Run this lookup in a transaction/snapshot to prevent source/chunk/decision values from being read inconsistently. Eligibility is rechecked after the AI call, so a revocation during retrieval is observed at lookup time. Define the required isolation and revocation latency with the database owner; do not claim there is no race after the read completes.

## Current execution status

AI.3D tests exercise typed synthetic fixtures and negative cases, but no TypeORM lookup exists and no actual rows were read. There are no database-backed eligibility results. The mapping is ready for review, not a claim of persistence readiness. Update FastAPI's current expected-column SQL to the approved normalized schema rather than adding duplicate mutable `ragEligible` booleans to satisfy a stale query.
