# AI.3D — Local integration test report

## Implemented and tested locally

- Request validation and serialization for `legal-retrieval/v1`.
- Private destination allow-list/HTTPS validation reused from existing NestJS configuration code.
- Service-to-service Bearer header, generated request ID, manual redirects and bounded timeout.
- Connection failure, timeout, upstream 5xx, malformed JSON, unsupported version and malformed response mapping to safe errors.
- Orchestration order: request validation -> mocked private client -> mandatory eligibility revalidation with the same `as_of` date.
- Candidate revalidation against synthetic, explicitly non-legal authoritative snapshots; negative cases are listed in `61_ELIGIBILITY_REVALIDATION_SPECIFICATION.md`.
- No frontend or public route activation; no dependency install.

## Commands and results

From `backend/`:

```powershell
npm.cmd test -- --runInBand src/modules/public-api/ai-engine/internal-retrieval.client.spec.ts src/modules/public-api/ai-engine/retrieval-integration.service.spec.ts src/modules/legal-source/retrieval-eligibility.service.spec.ts src/modules/legal-source/contracts/legal-document-metadata-v1.spec.ts src/modules/public-api/ai-engine/http-ai-engine.client.spec.ts src/modules/public-api/public-api.service.spec.ts
npm.cmd run build
```

Result: **6 suites, 40 tests passed**; NestJS build passed.

## Not run / not demonstrated

- No local DB or Supabase connection; no migration or DDL.
- No live FastAPI process was started. Client tests use mocked HTTP responses; FastAPI ASGI tests from AI.3C separately exercise auth/Pydantic/fail-closed behavior.
- No successful retrieval against a real eligible schema; there is no approved persistence schema or metadata lookup adapter.
- No public controller was wired. Private network ingress/TLS/secrets are not verified from a deployment.
- Test fixtures use fabricated, clearly labeled synthetic metadata and content. They are not legal sources, evidence, or approval.

## Interpretation

The NestJS transport and fail-closed revalidation mechanics pass locally. This establishes component behavior, not complete end-to-end eligibility enforcement against persisted records. A repository adapter and isolated schema are required for that claim.
