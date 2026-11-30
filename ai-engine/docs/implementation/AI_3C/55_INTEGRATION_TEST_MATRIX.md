# AI.3C — Integration test matrix

All test records and passages in this matrix are synthetic technical fixtures, not legal documents, legal metadata, or legal approvals. Tests do not connect to a database unless an explicit test opt-in is enabled.

| # | Scenario | Existing / added evidence | Result |
|---:|---|---|---|
| 1 | Valid v1 contract | FastAPI request model; NestJS typed request and response validator; Python API serialization test | Component compatible; no connected NestJS retrieval caller. |
| 2 | Unsupported contract version | `tests.test_retrieval_fusion.test_request_rejects_unknown_contract_version`; NestJS contract validator spec | Pass. |
| 3 | Missing source provenance | `tests.test_legal_metadata.test_missing_provenance_is_rejected` | Pass in Python metadata validation. No persisted NestJS metadata row to test. |
| 4 | Invalid SHA-256 | Strict metadata model pattern and hash-bound evidence tests in `test_legal_metadata` | Pass in Python; NestJS helper returns false for non-matching hash format. Full TS runtime schema parity is absent. |
| 5 | Parent document not eligible | `test_chunk_eligibility_is_inherited_and_hash_bound` | Pass in Python synthetic metadata path. |
| 6 | Chunk not reviewed | `test_pending_chunk_review_cannot_be_rag_eligible` and chunk inheritance test | Pass in Python. |
| 7 | Source version changed | `test_version_or_file_hash_change_invalidates_embedding` | Pass in Python. No persisted version transition in NestJS. |
| 8 | Stale embedding | Same stale version/hash test plus `embedding_is_current` checks | Pass in Python contract logic. Retrieval SQL filters model config but schema lacks the source-version/checksum joins needed for full binding. |
| 9 | Unauthorized request | `test_retrieval_route_is_private_and_fails_closed_when_not_configured` | Pass: missing token is 401; configured caller reaches fail-closed readiness. |
| 10 | AI Engine unavailable | Existing NestJS `http-ai-engine.client.spec.ts` network and 5xx tests | Pass for existing generation client. No retrieval client exists to test. |
| 11 | Malformed response | NestJS retrieval validator accepts exact v1 and rejects bad version, missing/extra fields, invalid chunk ID text, and NaN timing; generation client rejects malformed JSON | Pass at component boundary. No live retrieval caller. |
| 12 | Empty retrieval result | Added FastAPI API test stubs service with empty dense/lexical/hybrid arrays; NestJS validator test accepts empty v1 arrays and zero counts | Pass; empty means no passages and does not imply readiness/eligibility. |
| 13 | Invalid citation reference | `backend/src/modules/public-api/public-api.service.spec.ts` rejects invalid/unknown citation UUIDs | Pass for generation citation path. No returned-passage-to-version citation mapping exists for retrieval. |
| 14 | FastAPI eligibility override attempt | Retrieval request schema has no approval fields; retrieval route has no approval/write method; strict extra-field rejection is tested | Engine cannot override via declared request contract. End-to-end NestJS independent revalidation is missing, so the complete bypass criterion is unverified. |

## Not demonstrated

- NestJS request serialization to `/internal/v1/retrieve`, because no such client method exists.
- Successful retrieval against current TypeORM schema, because eligibility columns are absent and FastAPI deliberately returns not-ready.
- Cross-service authentication on a live process/network, timeout behavior for a retrieval caller, source hash/version comparison, or end-to-end stale-chunk rejection.
- Legal source eligibility. No synthetic fixture is an approval, and no corpus source is eligible.
