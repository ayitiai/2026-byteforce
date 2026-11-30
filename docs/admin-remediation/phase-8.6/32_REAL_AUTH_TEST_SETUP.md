# Phase 8.6.6B - Real Auth test setup

## Code paths inspected

- Frontend configuration is read from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Auth is disabled unless both are configured.
- `LoginForm` uses `signInWithPassword` from the Supabase JS client; the normal `/connexion?next=/admin` path returns to the requested route after sign-in.
- The session store subscribes to Supabase `getSession`/`onAuthStateChange`. `getAccessToken()` reads the SDK session and attempts `refreshSession()` when expiry is within 30 seconds.
- `adminRequest()` stops with a client-side 401 if no session token exists; otherwise it sends `Authorization: Bearer <access_token>`.
- `AdminGuard` reads the role from Supabase `app_metadata` and, with the default `VITE_ADMIN_REQUIRE_MFA=true`, gates the entire Control Center through Supabase MFA status/enroll/challenge calls.
- Nest `AuthGuard` calls `AuthService.validateToken()`. The service checks both `auth.getUser(token)` and `auth.getClaims(token)`, and requires the verified claims subject to match the user id. Nest then reads roles and permissions from `app_metadata` and AAL from verified claims.
- Nest `MfaGuard` checks the verified principal AAL. The API requires AAL2 for users and audit reads; dashboard metrics, corpus, legal-source and activity routes have role/permission gates but no route-level AAL2 decorator.

No auth behavior was changed: inspection found missing environment/test infrastructure, not evidence of a defective production auth path. The existing auth token unit tests cover refresh logic with mocks and are not real Auth proof.

## Local-only setup

1. Install the Supabase CLI and start Docker Desktop or another compatible runtime. The local-only `supabase/config.toml` is prepared with a fixed test project id, API/DB/Studio ports and localhost redirect URLs. Start the stack from the repository root and keep it on loopback.
2. In `frontend/`, copy `.env.e2e.example` to ignored `.env.e2e.local`. Fill the local anon key and a local synthetic `.test` user. Never use a service-role key in `VITE_*` or the frontend file.
3. Run `npm.cmd run test:e2e:auth:preflight`. It refuses non-loopback Supabase/API URLs, non-local project refs, service keys and non-test email domains. It prints origins and status only, never key/password/email values.
4. Prepare local Auth users in Supabase Studio or a trusted local admin operation. Use `app_metadata` roles/permissions required by the Nest guards. Re-login after metadata changes so the browser receives refreshed claims. Do not add a role-change API or give a user the ability to grant themself admin.
5. Enroll TOTP on the MFA test admin through the application's real Supabase MFA flow. Keep a separate AAL1 user to verify route-level refusals. No manually edited JWT or localStorage session is acceptable.
6. Start Nest with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and DB variables all pointing to the same local stack. Ensure migrations and seed data are local. Start Nest on a loopback port, then configure the E2E API URL to that server.
7. Sign in in the browser using the actual login form; verify the SDK session, token-bearing request, Nest acceptance, and database result. Never route admin API requests to Playwright mocks for a result claimed as full-stack E2E.
8. Use isolated test records, remove them after the run, and avoid writing tokens, MFA codes, emails or response bodies to traces.

Supabase local config reference: [CLI config](https://supabase.com/docs/guides/local-development/cli/config). The real TOTP enrollment/challenge/verify path is described in [Supabase TOTP MFA](https://supabase.com/docs/guides/auth/auth-mfa/totp).

The repository's current isolated PostgreSQL script runs tests then destroys its cluster. It does not keep Nest available for a browser run. A real browser-to-Nest run therefore also needs a test-server lifecycle that connects Nest to the same disposable database while Playwright runs; this lifecycle has not been created or verified in this phase.

### Required authorization behavior

- Standard user: no admin role; API returns 403 for admin resources.
- Limited admin: correct app metadata role but omit one API permission; Nest returns 403.
- Admin at AAL1: dashboard/corpus/legal-source/activity routes can pass backend AAL checks when role+permission allow; `/users`, user detail and `/audit-logs` return 403 without AAL2. The current frontend global MFA gate may challenge/enroll before any Control Center route.
- Admin at AAL2: user and audit reads can proceed if role and permission also match.
- No bearer/expired bearer: Nest returns 401.

The exact permission list should be taken from `backend/src/modules/admin/admin.controller.ts` and the test setup, not guessed in frontend metadata.
