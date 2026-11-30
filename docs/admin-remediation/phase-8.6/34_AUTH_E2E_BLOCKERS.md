# Phase 8.6.6B - Auth E2E blockers and next actions

## Hard blockers

1. **No local Supabase services.** The Supabase CLI is missing. Docker CLI is present but the daemon is unavailable (`docker info` exit 1). A loopback-only `supabase/config.toml` is now prepared, but no service is running.
2. **No explicitly authorized remote test project.** No remote URL/ref or test account was supplied. Remote projects are rejected by the new preflight; no remote project was contacted.
3. **No real test identities.** Admin/limited-admin roles and MFA factors must be created in the non-production Auth service. No test credentials were supplied or read.
4. **No live Nest browser target.** Phase 8.6.2's runner starts isolated PostgreSQL for Jest and removes it when tests finish. It does not keep a database/Nest process up while Playwright signs in.
5. **MFA browser flow remains unverified.** Backend tests assert AAL decisions using controlled test principals; no TOTP enrollment or real AAL1 -> AAL2 transition occurred.
6. **Some admin routes do not exist.** Training and deployment 404 routes remain product/API blockers, not authentication failures. Document, corpus and legal-source mutation workflows are also not implemented.

## Prepared files and checks

- `supabase/config.toml`: local-only `project_id` is fixed to `juripredict-e2e-local`; API, DB and Studio ports are local defaults.
- `frontend/.env.e2e.example`: blank, loopback-only E2E template; copy to ignored `.env.e2e.local` on the local machine.
- `frontend/scripts/validate-e2e-auth-env.mjs`: refuses non-local Supabase/API hosts, wrong project alias, private keys, or non-`.test` accounts. It does not log credentials or perform Auth.
- `frontend/scripts/validate-e2e-auth-env.test.mjs`: unit tests only for config validation; no token/session or network.
- Package scripts: `test:e2e:auth:preflight` and `test:e2e:auth:preflight:test`.

Verification: preflight unit tests **6 passed**. Running the actual preflight without a configured local file safely stopped with `Missing required E2E setting: E2E_ENV`. This is the expected result for the current workspace, not a successful Auth test.

## Required to resume

- Make Docker Engine available and install Supabase CLI, then start a loopback-only local Supabase stack; or provide explicit authorization for a separate test-only Supabase project. Do not send credentials in chat; enter local credentials only in ignored `.env.e2e.local`.
- Create synthetic `.test` users, safely assign `app_metadata` roles/permissions, and enroll MFA on the admin test user.
- Keep a disposable local database alive while Nest runs. Apply the backend migrations to that isolated database; do not use production or a shared developer DB.
- Add a runner that starts Nest with only the authorized local Supabase/PostgreSQL environment, waits for health, runs Playwright through the actual login UI, then tears down the app and database.
- Assert real Supabase login, bearer transmission, Nest JWT verification, RBAC/permissions, AAL1 refusal on `@RequireAal2()` endpoints, MFA enrollment/challenge, AAL2 success, refresh/logout, and persistence.
- Keep missing feature endpoints as BLOCKED. Do not fake their response or confuse their absence with an Auth failure.

Until these prerequisites are met, Phase 8.6.6B remains **NOT VERIFIED**. No production setting was changed; no commit or push was made.

