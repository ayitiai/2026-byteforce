# AI.3C — NestJS eligibility enforcement

**Result: PARTIAL; full retrieval eligibility enforcement is not implemented.**

## Responsibility check

- **Authentication / authorization:** public protected AI routes are owned by NestJS guards. NestJS uses its configured service credential when calling the private FastAPI client. FastAPI's internal endpoints require a separate Bearer service token. This audit did not start either server or verify deployed network rules.
- **Legal source metadata:** NestJS persists legacy source fields (`verificationStatus`, verifier/time, `inForce`, and publication/effective/repeal dates). It does not persist the complete `legal-document-metadata/v1` record, hash-bound decisions, relationship reviews, extraction/OCR state, or immutable source versions.
- **Document approval:** AI.3B metadata contract helpers can evaluate a supplied object, but no persistence or approval workflow connects those helpers to legal-source records. Existing `verificationStatus='validated'` is not equivalent to all required legal approvals.
- **Chunk eligibility:** current `LegalSourceChunk` has no source hash/version, extraction review, chunk review, or `ragEligible` fields. Existing public search filters legacy parent source status, but this does not establish v1 chunk eligibility or stale-version safety.
- **Citation validation:** `PublicApiService` rejects malformed and unknown citation UUIDs, reloads chunks with source, filters jurisdiction/current legacy source state, and replaces engine-provided display metadata with database values. This is useful protection for generation citations, but it does not independently validate retrieved chunk hash/version against an approved v1 record.

## Requested rejection cases

The Python metadata validators reject missing provenance, malformed hashes, unverified provenance, pending legal review, repealed/superseded legal status, pending OCR, pending chunk review, rejected eligibility, ineligible parents, mismatched source hash/version, and stale embeddings. Local synthetic tests exercise these validators. NestJS's `isRagEligibleMetadataV1` also returns false for the main legal/extraction gates when given metadata, but the current entity/repository path cannot load those values.

There is no end-to-end NestJS eligibility query to test against the actual persistence schema. The FastAPI SQL path is fail-closed on schema absence and applies source/chunk predicates in both vector and lexical queries. It cannot write approval fields or change metadata; its service has no approval operation. Yet NestJS's promised independent match/revalidation of each retrieved result is missing. Thus an engine response is not presently accepted as a trusted eligible passage by an implemented v1 NestJS retrieval path.

## Conclusion

Do not treat the legacy `inForce` or `verificationStatus` columns, a passing metadata-object helper test, or an AI Engine eligibility count as legal approval. Keep every corpus record ineligible until persistent versioned metadata, reviewer workflow, chunk/embedding provenance, and NestJS-side response revalidation exist and have appropriate human/legal approval.
