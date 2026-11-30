# AI Engine network security

The FastAPI AI Engine is not present in this workspace. NestJS uses an injectable client and continues to return its fail-closed unavailable response until `AI_ENGINE_BASE_URL` and `AI_ENGINE_SERVICE_TOKEN` are both configured.

## Configuration

- `AI_ENGINE_BASE_URL`: absolute URL with no user information, query or fragment.
- `AI_ENGINE_ALLOWED_HOSTS`: comma-separated exact DNS names; no wildcards. Every non-loopback URL hostname must match exactly.
- `AI_ENGINE_ALLOWED_PORTS`: comma-separated ports. Production default is `443`; development defaults are `443,8443,3000,8000`.
- `AI_ENGINE_ALLOW_LOCALHOST=true`: explicit development-only exception for localhost/loopback. It is rejected in production.
- `AI_ENGINE_SERVICE_TOKEN`: server-side secret from a secret manager; never expose it to Vite or logs.
- `AI_ENGINE_ANSWER_TIMEOUT_MS`, `AI_ENGINE_ANALYSIS_TIMEOUT_MS`: bounded request timeouts.

The HTTP client sends a generated correlation ID, uses bounded timeouts, and sets `redirect: 'manual'`, so an upstream 3xx response is rejected rather than followed with the bearer token. Hostnames resolving as IP literals, local/private suffixes and non-loopback IP addresses are rejected. HTTPS is mandatory in production.

## Infrastructure requirement and limitation

An exact hostname allowlist is not a substitute for DNS pinning or network egress controls. Deploy the engine on a private network and permit outbound connections only to its fixed service address/port. Prevent DNS changes that could resolve an approved name to loopback, link-local, private or cloud metadata addresses. Validate the resolved destination at the network boundary and monitor DNS/egress changes. The application does not pin DNS resolutions, and no production network was available to verify these controls.

`HttpAIEngineClient` parses JSON into TypeScript interface types, which alone is not runtime validation. `PublicApiService` validates required top-level fields for answer/analyze/explain responses and reconciles answer citation UUIDs against validated, current database chunks before returning citations. Nested qualification/scenario/warning structures are not yet deeply schema-validated. No functioning RAG or FastAPI service is claimed.
