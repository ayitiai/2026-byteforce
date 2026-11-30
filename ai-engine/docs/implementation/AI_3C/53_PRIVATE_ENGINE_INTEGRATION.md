# AI.3C — Private AI Engine integration

**Result: PARTIAL.** Local component tests establish FastAPI parsing/authentication and NestJS client behavior separately. There is no v1 NestJS retrieval caller, so a complete cross-process integration was not possible.

## Observed paths

- FastAPI mounts `POST /internal/v1/retrieve`, validates strict Pydantic input/output, compares the service Bearer token in constant time, and returns 401, 422, 503, or 504 for the documented cases. A missing service token makes the private API not-ready.
- FastAPI retrieval only reads a loopback PostgreSQL URL ending `_test`, sets connections read-only, and returns not-ready when required metadata schema is absent.
- NestJS `HttpAIEngineClient` sends service Bearer auth, JSON, a generated request ID, manual redirect handling, timeout/abort, and maps network/5xx errors to safe 503 responses. It currently calls only generation endpoints; those FastAPI endpoints return `503 rag_pipeline_not_ready`.
- NestJS provides `validateInternalRetrievalResponseV1`, which rejects unknown/missing keys, unsupported versions, malformed required strings, invalid ranks/scores/timings, and wrong array types. It has no retrieval HTTP caller.
- No frontend calls FastAPI directly in the inspected code. A private deployment/network boundary cannot be proven by source inspection; only service-token checks and current local binding instructions were reviewed.

## Test evidence

Synthetic local tests cover request parsing, unsupported contract version/unknown fields, missing auth, configured auth, not-ready retrieval, no leakage of database errors, empty v1 result serialization, NestJS service auth/header/body serialization for existing endpoints, timeouts/transport/outage handling, malformed NestJS response validation, and disabled generation behavior. See `55_INTEGRATION_TEST_MATRIX.md`.

No live NestJS-to-FastAPI retrieval request was sent, no local database was contacted, and no service credential was logged or exposed. To validate a successful retrieval path later, first implement the caller and persistent metadata contract, then use only a disposable loopback `_test` database and synthetic records. Do not enable answer generation as a substitute.
