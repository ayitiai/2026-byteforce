# Production security configuration

Status: implementation guidance and local checks; deployment values and external controls were not inspected.

## Required settings

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`: backend validates access tokens with Supabase `getUser()` and verifies signed JWT claims with `getClaims()` before using `aal`.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`: use a dedicated runtime role (see `POSTGRESQL_LEAST_PRIVILEGE.md`). TLS certificate verification is enabled for non-loopback connections.
- `CORS_ORIGINS`: exact comma-separated browser origins; do not use `*`.
- `AI_ENGINE_BASE_URL`, `AI_ENGINE_ALLOWED_HOSTS`, `AI_ENGINE_ALLOWED_PORTS`, `AI_ENGINE_SERVICE_TOKEN`: set together for the future engine. The token remains backend-only. Production requires HTTPS and port 443.
- `OBSERVE_ENABLED`: defaults off. Enable only after provider payload, access, residency and retention settings are reviewed. Do not send request bodies, legal text, tokens or authorization headers to telemetry.
- Frontend build: set `VITE_API_BASE_URL` to the deployed HTTPS backend URL and configure Supabase public URL/key. Production build fails when the API URL is absent or unsafe.

Never put secrets in Vite `VITE_*` variables. Use the deployment secret manager for backend credentials. Rotate any credential that was exposed in a repository or log; no environment file contents were inspected for this review.

## Enforced in source

- Protected NestJS operations validate bearer tokens through Supabase. The three user-administration endpoints additionally require role `admin`, verified `aal2`, and an operation permission from trusted Supabase `app_metadata.permissions`.
- Browser API requests carry bearer credentials only to the validated configured API origin and use `redirect: 'error'`.
- AI Engine destinations use exact hostname and port allowlists, reject IP/private/local names, and authenticated fetches do not follow redirects.
- TypeORM schema synchronization is disabled. PostgreSQL TLS verifies the certificate outside loopback development.
- External Observe instrumentation is opt-in and disabled by default.

## Release checks still required

Configure and verify Supabase admin permission claims, production CORS and CSP origins, DNS/egress restrictions, database role grants, TLS, secret-manager rotation, backup recovery, and staging browser flows. No deployment is declared production-ready from source-level checks.
