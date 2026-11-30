# Frontend security configuration

## API endpoint

Set `VITE_API_BASE_URL` at build time. Production requires a valid absolute HTTPS URL, standard HTTPS port, and no username/password, query or fragment. Production loopback/IP destinations are rejected. A missing production value fails the build/module initialization. Development defaults to `http://localhost:3000` and permits HTTP only for localhost and loopback addresses. `VITE_API_URL` remains a legacy alias for local compatibility.

API calls require a same-origin relative path, send bearer tokens only to this configured API origin, and use `redirect: 'error'` so fetch does not forward authorization headers across a redirect. Never put service secrets in `VITE_*` variables; Vite embeds them in public assets.

## CSP rollout

`vercel.json` currently emits `Content-Security-Policy-Report-Only`. Keep report-only in staging while collecting browser violations for the actual Supabase project, production API, PDF/viewer, workers, fonts, images and optional voice providers. The current header contains a broad `*.supabase.co` source and inline styles; replace these with exact deployment origins and nonce/hash or justified style handling after observing real requirements. The production backend hostname is deployment-specific and must be inserted into `connect-src` before enforcement. No staging browser, provider configuration or CSP report endpoint was available, so this review does not claim an enforced CSP is safe. Do not switch to `Content-Security-Policy` until browser flows pass in staging.

## Authentication

Supabase browser configuration uses only its public anon key. Client MFA gating is user experience; the backend independently verifies signed `aal2` claims for sensitive administration. Configure MFA in Supabase and use admin accounts with server-managed `app_metadata.permissions` matching each operation. `user_metadata` is not an authority for roles.

## Staging validation status

No Vercel staging deployment or staging origins were provided. Keep CSP in Report-Only. The Playwright runner overrides `VITE_API_BASE_URL` with a closed loopback port, while optional backend contract E2E accepts only a loopback HTTP origin. This prevents test requests from reaching a developer-configured or production API. No CSP violation data exists to classify; use a staging browser report before changing the Vercel header to enforced CSP.
