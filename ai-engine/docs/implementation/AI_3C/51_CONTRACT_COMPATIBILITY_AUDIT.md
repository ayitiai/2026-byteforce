# AI.3C — Contract compatibility audit

**Result: PARTIAL.** The metadata and retrieval models are compatible in their principal field names, but there is no connected NestJS retrieval client or persistent metadata model to validate end to end. No fields were adapted or discarded in this audit.

## Sources inspected

- AI.1 reconciliation: `AI_1/01_CONTRACT_RECONCILIATION.md`.
- AI.2 blocker report: `AI_2/08_REMAINING_BLOCKERS.md`.
- AI.2B proposal and AI.3 / AI.3B specifications: `AI_3/37_RETRIEVAL_ENGINE_ARCHITECTURE.md`, `AI_3/41_LEGAL_ELIGIBILITY_FILTERS.md`, `AI_3B/44_LEGAL_METADATA_SPECIFICATION.md`, `45_DOCUMENT_LIFECYCLE_SPECIFICATION.md`, `46_CHUNK_PROVENANCE_SPECIFICATION.md`, `47_NESTJS_AI_ENGINE_CONTRACT.md`.
- Current source: FastAPI `app/legal_metadata/models.py`, `app/retrieval/models.py`, `app/retrieval/postgres.py`, `app/api/routes/internal.py`; NestJS legal-source entities/contracts/repositories and public API client/service.

## Compatible portions

| Area | Python / FastAPI | NestJS | Finding |
|---|---|---|---|
| Metadata version | `legal-document-metadata/v1` literal | Same literal | Compatible as a declared contract; NestJS type alone does not runtime-validate all metadata invariants. |
| Controlled source types/statuses | String enums | String literal arrays / unions | Values inspected match. Existing legacy `LegalSourceType` also matches the six retrieval types. |
| Retrieval request | `legal-retrieval/v1`, query max 500, HT jurisdiction, `ht/fr/en`, six document types, date, top_k 1–50 | Mirrored interface with the same names, enum values and bounds documented | Mostly compatible. Python supplies defaults for `jurisdictions`, `as_of`, `top_k`; the TypeScript interface requires `jurisdictions` and marks the latter two optional. A caller that omits jurisdiction is accepted by FastAPI but cannot satisfy the TS type. |
| Retrieval response | `dense`, `lexical`, `hybrid`, `timings`; strict Pydantic models | Same keys; strict runtime output validator | Field names and principal types align. Pydantic emits the nullable fields with defaults; NestJS requires every passage key. A producer omitting defaults would be rejected, which is appropriately fail-closed. |
| Identifiers | IDs are strings in retrieval response; persisted chunk provenance uses UUIDs | Retrieval mirror strings; legacy entities UUIDs | Wire type is compatible, but no NestJS mapping/revalidation connects returned IDs to source-version metadata. |
| Hash/version | 64 lowercase hex SHA-256, source version and chunk checksum in metadata models | Eligibility helper checks 64 lowercase hex and source hash-bound evidence | The NestJS metadata mirror is weaker than Python: it does not implement Pydantic's full runtime shape/date/evidence validation or chunk/embedding provenance functions. This is a parity gap, not safe grounds to relax Python validation. |
| Lifecycle | Explicit provenance/legal/extraction/chunk/rejection gates | `isRagEligibleMetadataV1` checks a subset of those gates | Principal pending/repealed/superseded/OCR/chunk states fail closed in the helper, but the NestJS database entities do not persist this v1 lifecycle. |
| Errors | 401 auth, 422 request validation, 503 not-ready, 504 timeout | Existing generation client maps 401/422 to 502, 5xx/transport/timeout to 503 | Deliberate generic upstream mapping, but applies to answers/analyze/explain only. No retrieval client maps retrieval errors. |

## Mismatches / unverified contract points

1. `InternalRetrievalRequestV1.jurisdictions` is required in TypeScript; FastAPI defaults it to `['HT']`. Align one side before a caller is implemented.
2. NestJS has a strict response validator but no v1 retrieval HTTP client, serialization path, or call site. The existing `HttpAIEngineClient` calls only `/answers`, `/analyze`, and `/explain`.
3. The full legal metadata contract is typed but not persisted by `LegalSource`, `LegalSourceChunk`, or `LegalChunkEmbedding`. No database-backed NestJS method can establish v1 eligibility today.
4. Retrieval SQL expects columns such as `sourceVerificationStatus`, `legalApplicabilityStatus`, and `ragEligible` on `legal_source`, plus extraction/chunk review and `ragEligible` fields on `legal_source_chunk`. Those columns are absent from current entity mappings and migration definitions inspected. Schema validation therefore returns not-ready against the existing schema.
5. `LEGAL_STATUSES` and `DOCUMENT_RELATIONSHIPS` are metadata-contract values; the legacy source entities store only `inForce`, dates, and a basic `verificationStatus`. Repeal dates alone do not encode supersession, amendment effect, consolidation, OCR, or review evidence.
6. Response passage IDs and `source_hash` / `document_version` are not joined back by NestJS to independently established eligible metadata. The existing citation recheck is for generated-answer UUID citations against legacy source state; it is not the missing retrieval response/version check.
7. `as_of` and retrieval date filtering are present in FastAPI SQL. Existing NestJS citation verification uses database `CURRENT_DATE`; no shared as-of parameter exists for a future retrieval integration.
8. FastAPI retrieval does not accept eligibility overrides, but it computes eligibility from SQL metadata. Since the metadata schema is absent and NestJS revalidation is not connected, full-path immunity to fabricated engine rows is unverified.

The database, API deployment, and legal source records were not contacted or changed. These findings keep acceptance partial.
