# AI.3D — NestJS retrieval client specification

## Implemented locally

New `InternalRetrievalClient` posts only to `/internal/v1/retrieve`. It reuses `validateAIEngineDestination`: production requires HTTPS; allowed host and port lists are explicit; credentials/query/fragment in the URL and non-loopback IP targets are rejected; loopback requires a non-production opt-in. Use the existing server-only `AI_ENGINE_BASE_URL`, `AI_ENGINE_SERVICE_TOKEN`, `AI_ENGINE_ALLOWED_HOSTS`, and `AI_ENGINE_ALLOWED_PORTS` configuration. The service token is never logged or included in an exception response.

The client validates an allow-listed request shape and normalizes jurisdiction to `['HT']`, with explicit `as_of` and `top_k` defaults. It accepts only contract v1, query length 1–500 with non-whitespace alphanumeric content, Haiti jurisdiction, supported document types/languages, valid ISO date, and top_k 1–50. Unknown fields (including any eligibility/approval field) fail before network I/O. It sends a generated request ID, service Bearer token, JSON body, manual redirect policy, abort timeout (default 15 seconds, bounded 100–120,000 ms), and maps transport/timeout/429/5xx to safe 503 and non-2xx/malformed or incompatible response to safe 502.

`RetrievalIntegrationService` composes request validation, transport and `RetrievalEligibilityService.revalidate` in that order. This prevents a caller of that integration class from accidentally returning unvalidated candidates. Neither service is registered in `PublicApiModule`, and no controller calls them; the missing authoritative lookup adapter prevents safe DI activation.

## Tests

Mocked FastAPI responses validate request serialization/auth/request ID, invalid-request short circuit, v1 response acceptance, unsupported/malformed response rejection, timeout, connection error, 503 mapping, secret/detail redaction, and that orchestration calls revalidation with the same as-of date. An attempted `rag_eligible` request property is rejected before fetch.

## Wiring required after persistence review

Provide config through the existing NestJS configuration module; instantiate the client with existing destination allow-list configuration; inject a reviewed read-only metadata lookup into the revalidator; register both only in a private backend module. Do not expose a FastAPI URL or service credential to frontend configuration. A public API controller/product call site requires separate authorization and legal-policy review and is intentionally absent.
