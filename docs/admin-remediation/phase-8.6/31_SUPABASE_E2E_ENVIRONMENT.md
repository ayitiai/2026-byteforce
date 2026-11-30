# Phase 8.6.6B - Supabase E2E environment inventory

## Current environment result

Option C from the request applies. No real Supabase Auth environment is available in this workspace:

- The `supabase` CLI is not installed.
- The Docker CLI exists, but `docker info` exits 1 and returns no server version; Docker Engine is not reachable.
- Before this phase, the repository had no Supabase local config. This phase added a local-only `supabase/config.toml` with project id `juripredict-e2e-local` and local Auth/API/DB/Studio ports; no services have been started.
- The frontend currently runs in its local demo-role mode for Playwright. That mode supplies a visual role only, not a Supabase session.
- `npm.cmd run test:e2e:auth:preflight` refuses to continue with `Missing required E2E setting: E2E_ENV`. No setting values or secrets were printed.
- No remote test project was provided or authorized. No production files, project, account, or credential were inspected or used.
- The PostgreSQL cluster created in Phase 8.6.6 was temporary and removed after the 28 backend tests. It did not include Supabase Auth and is not a long-running Nest/browser target.

This report does not claim Supabase Auth was tested.

## Safe local configuration added

`frontend/.env.e2e.example` contains blank E2E values. Copy it to `frontend/.env.e2e.local` on the developer machine; `.env.e2e.local` is ignored by Git. The preflight reads that file without printing its values.

`npm.cmd run test:e2e:auth:preflight` permits only:

- `E2E_ENV=local` and project id `juripredict-e2e-local`, exactly matching the local config file.
- Supabase Auth URL `http://localhost:54321` or another loopback host on port 54321.
- Backend URL on an HTTP loopback host only.
- An anon/publishable key (or a legacy JWT-shaped anon key whose decoded role is `anon`); `sb_secret_` and `sb_service_role_` values are refused.
- Test email addresses in the reserved `.test` domain.

This is structural validation only. It neither checks a JWT signature nor contacts Auth, logs in, starts Nest, or validates PostgreSQL. Passing preflight is not proof of isolation or authentication.

## What is still needed

1. Start Docker Desktop or another Docker-compatible runtime.
2. Install the Supabase CLI using its official guide, then run the local stack from the repository root and verify Studio/Auth/PostgreSQL are healthy.
3. Create synthetic users only in local Auth. Set `app_metadata.roles` and `app_metadata.permissions` through a trusted local admin operation; never from user-editable metadata or a public role endpoint.
4. Configure Nest with the same local Auth URL/anon key and a dedicated local PostgreSQL database. Apply backend migrations there. Do not point the browser or Nest at the production project/database.
5. Keep an AAL1 admin/test principal and a separate MFA-enrolled test admin. The admin UI's default global MFA gate will require enrollment/challenge before entering the Control Center.
6. Start the real Nest server against that test database and Auth instance, then run the browser login with the normal email/password form. Verify the actual bearer reaches Nest and that `getUser` and verified `getClaims` accept it.

Supabase documents local development as requiring the CLI and container runtime; the local stack is for development/test and must not be exposed publicly: [Local Development & CLI](https://supabase.com/docs/guides/local-development), [local CLI workflow](https://supabase.com/docs/guides/local-development/cli-workflows).
