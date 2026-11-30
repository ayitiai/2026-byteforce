# AI.3 — Legal Eligibility Filters

## SQL gates

Before any retrieval SQL is run, the repository checks for required catalog columns. Its SQL then requires:

- requested jurisdiction;
- source verification state `validated`, a non-null verification timestamp, and a non-blank reviewer;
- provenance state `verified`;
- legal applicability state `approved`;
- explicit source and chunk `ragEligible = true`;
- extraction and chunk review states `approved`;
- `inForce = true`;
- publication/effective dates not later than the requested `as_of` date, when supplied;
- no repeal date on or before `as_of`;
- optional requested source types;
- a matching pinned model/revision/preprocessing record with 384D L2 embedding.

These predicates are included in dense, lexical, and eligible-document count queries; filtering is not deferred to Python. Dates and all request values are parameterized. There is no query option to include unverified, pending, repealed, or unreviewed content.

## Existing schema gap

Catalog inspection of the isolated `juripredict_ai2b5_test` database found current source fields `verificationStatus`, `verifiedAt`, `verifiedBy`, `inForce`, `publishedAt`, `effectiveFrom`, `repealedAt`, `jurisdiction`, and `sourceType`, plus chunk text/reference/language and embedding provenance. It does **not** contain `sourceVerificationStatus`, `legalApplicabilityStatus`, `ragEligible`, `extractionReviewStatus`, or `chunkReviewStatus`.

The retrieval service therefore fails closed with a structured 503 and returns no rows against the current public schema. It does not infer approval from missing columns, synthesize legal metadata, or add an AI Engine migration. The backend team owns schema/migrations; the missing metadata requires a separately reviewed additive design and migration before legal retrieval can be enabled.

## Known limits

The current `legal_source` table does not expose a canonical source hash, per-chunk page number, or explicit supersession relationship/status. The output marks unavailable trace fields `null`; it does not substitute a chunk hash or infer a page. Current-law filtering uses `inForce`, `effectiveFrom`, `publishedAt`, and `repealedAt`; it cannot answer historical-law queries or independently verify a supersession chain. The current schema’s `verificationStatus` does not by itself prove provenance, legal applicability, OCR review, or chunk review. Review-state accepted values must be agreed with the backend's future metadata contract before the gate is operational on real rows.
