# Phase 8.6.6 - Traceability, missing APIs and hosting

## Evidence chain

`17_FRONTEND_E2E_REMEDIATION.md` records the Playwright failures and local 401 cause. `18_BACKEND_E2E_RESULTS.md` records Nest HTTP tests with isolated PostgreSQL and Auth limits. `19_ADMIN_E2E_SCENARIOS.csv` maps all 15 requested flows to a route, evidence and status. Playwright traces are generated outside the Vite frontend at `../.playwright-results`. They contain no real tokens. The database runner removes its temporary cluster.

## Missing admin APIs

The current Nest controller exposes GET routes only for `users` (list/detail), `corpora`, `legal-sources`, `metrics/overview`, `metrics/analytics`, `activity` and `audit-logs`. Missing product APIs include subscriptions, models, model versions, training jobs, experiments, deployments, evaluations, datasets, admin documents, RAG runs, retrieval testing, vector indexes, legal reviews, conversations, feedback, services, API telemetry, security events, access policies, settings and integrations. Sessions belong to Supabase Auth; there is no Nest session route.

For each missing product API, define its HTTP contract, permissions, data owner, lifecycle, security rules and persistence tests before implementing its Nest DTO/guard/controller/service/repository. A third-party key does not create a product API. Select billing/MLOps vendors only if the product actually chooses to use them, then isolate their adapter in the backend and review cost/data handling.

## Supabase Auth test setup

Recommended developer/CI path: install the Supabase CLI and run a local Supabase stack with a Docker-compatible container runtime; apply schema/migrations and synthetic seed data; create a non-real admin test user; enable TOTP; configure local frontend/backend variables without committing them; then rerun Auth and browser E2E tests against this stack only. Supabase says a container runtime is required for `supabase start` and the local stack is development-only, not public: [Local Development & CLI](https://supabase.com/docs/guides/local-development), [local workflow](https://supabase.com/docs/guides/local-development/cli-workflows).

Alternative: an explicitly authorized Supabase project dedicated to tests, with synthetic records, separate credentials and MFA-enabled test admin. Never use production project/accounts. The anon key is a publishable client credential; service-role credentials stay server-side and never enter `VITE_*` variables.

## Suggested deployment layout

| Component | Practical option | Setup | Current repository state |
|---|---|---|---|
| React/Vite frontend | Vercel, deploy `frontend/` from Git | `VITE_API_BASE_URL` points to public HTTPS API. No provider secret in `VITE_*`. | Build succeeded in previous phase; no deployment/preview verified. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) |
| Nest API + Supabase data | Railway or equivalent Node/Docker host for Nest; Supabase hosted Auth/PostgreSQL | Restrict CORS to frontend domain; store backend config as service secrets; apply migrations in a reviewed staging environment. Keep DB/app near same region. | Admin routes partial; local PostgreSQL E2E passes; no hosted deployment verified. [Railway services](https://docs.railway.com/services), [secret variables](https://docs.railway.com/variables) |
| FastAPI/RAG engine | Separate private service in same Railway project/environment as Nest | Nest alone calls private engine URL; `AI_ENGINE_SERVICE_TOKEN` only server-side; no public engine endpoint. | FastAPI exists, but its private answer routes return `503 rag_pipeline_not_ready`; no LLM, embeddings, retrieval or DB access exists in the engine. [Railway private networking](https://docs.railway.com/networking/private-networking/how-it-works) |
| LLM provider | Choose model/provider after quality, privacy and cost evaluation; OpenAI API is one option | Create a project API key in provider portal; store in backend/engine secret store; use least scope, expiry/rotation, quotas. Call from server only. | No LLM provider is connected. Do not create or expose a key before selecting provider and data policy. [API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety), [create/manage a key](https://help.openai.com/en/articles/4936850-where-do-i-find-my-openai-api-key%253F.pls) |

The FastAPI README states that the engine does not yet generate embeddings, write to PostgreSQL, or make sources retrievable. Before sending legal narratives to a provider, implement PII minimization/redaction, retention/data review, citation grounding and evaluation gates. Do not advertise RAG as operational until those tests pass. Store all keys on servers; keep the browser limited to public Supabase configuration and API URL.

## Rerun steps

1. Confirm the target is local Supabase or an authorized test project; never load production `.env`.
2. Run `cd backend; npm.cmd run test:e2e:isolated` for isolated PostgreSQL persistence tests.
3. Start Nest against that isolated database and test Auth.
4. Run frontend `npm.cmd run test:e2e`; any supplied backend origin must be loopback and isolated.
5. Verify 401/403/AAL1/AAL2 paths and traces contain no tokens; remove synthetic users/factors/data.

The phase remains incomplete until real Auth admin browser flows and authorized write scenarios are run, and the eight reproduced admin failures are resolved. See `11_BACKEND_RESOURCE_STATUS.csv` and `15_FRONTEND_RESOURCE_STATUS.csv` for per-resource API blockers.
