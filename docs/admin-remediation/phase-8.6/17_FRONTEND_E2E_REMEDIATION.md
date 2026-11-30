# Phase 8.6.6 - Remediation E2E frontend

## Execution and status

The Playwright suite ran on 64 desktop/mobile tests. The initial run reproduced the prior report: 47 passed, 12 failed, 5 skipped. Trace review found two groups: an ambiguous PDF locator and admin tests whose REST client rejects the request before `fetch` because no Supabase session exists.

Corrections made:

- The PDF test now targets the supplied-copy article, which matches the actual served file. The generic Constitution heading matched two documents. Tests check the filename, MIME type and PDF bytes. All six PDF tests pass on desktop and mobile.
- The restricted-role test no longer expects the unavailable invite button. It verifies that user mutations stay hidden and the legal-expert role cannot open the admin users page. It passes on both viewports.
- The user status-filter test checks that `status=suspended` is sent.
- Training and deployment tests no longer fake successful 202 responses for missing routes. They classify the routes as BLOCKED and check an error state without inventing a training run or rollback.
- Playwright output moved outside Vite's watched frontend directory to `../.playwright-results`; writing traces no longer reloads the page.

## Admin harness cause

`e2e/admin.spec.js` intercepts Nest API URLs, but the REST client first calls `getAccessToken()`. The E2E server has no Supabase configuration and creates no session. The local demo role selector grants only a UI role; it does not create a JWT. `adminRequest` therefore raises a client-side 401 before `fetch`, so Playwright never reaches its route mock. This explains the missing user row, the expected 500 becoming a 401, and the blocked-route tests receiving 401 instead of reaching their 404 mock.

The Supabase CLI is absent and no Docker server is available in this environment. No authorized test account/project was supplied. I did not generate a fake JWT or use production credentials. Real Supabase Auth validation remains blocked until a local Supabase stack is available or a separate test project and MFA-enabled admin test user are authorized.

Five skips are justified and unchanged: the two `backend.integration.spec.js` scenarios are each skipped on desktop and mobile because no isolated loopback backend origin was supplied (4 skips); the desktop-only sidebar scenario is skipped on mobile (1 skip). No failing test was disabled.

## Analysis of each of the 12 initial failures

| # | Test and viewport | Component/service | Observed error | Cause | Correction and verification |
|---:|---|---|---|---|---|
| 1 | Users list, desktop | `Users` -> `usersApi` -> `adminRequest/getAccessToken` | Row absent; client alert 401 | Harness has no session | Do not fake Auth. Requires local Supabase or authorized test project. Still fails. |
| 2 | Users list, mobile | Same | Same; 401 before `fetch` | Harness has no session | Same. Still fails. |
| 3 | API 500/retry, desktop | `ListPage` -> `usersApi` | Expected 500, got session alert 401 | Harness had no session; old test targeted an unimplemented deployment route | Test now targets implemented users route; 500 mock still unreachable. Still fails. |
| 4 | API 500/retry, mobile | Same | Same; 401 before `fetch` | Harness has no session | Same. Still fails. |
| 5 | Training, desktop | `Training` -> `trainingJobsApi` | Expected mocked 404, got client 401 | No session; training API is absent | Removed fake 503/202 success; test asserts BLOCKED and no invented completion. Auth still blocks it. |
| 6 | Training, mobile | Same | Same; 401 before `fetch` | No session; training API is absent | Same. Auth still blocks it. |
| 7 | Deployment/rollback, desktop | `Deployment` -> `deploymentsApi` | Expected mocked 404, got client 401 | No session; deployment API is absent | Removed fake deployment and rollback 202; test asserts BLOCKED and no invented rollback. Auth still blocks it. |
| 8 | Deployment/rollback, mobile | Same | Same; 401 before `fetch` | No session; deployment API is absent | Same. Auth still blocks it. |
| 9 | Restricted role, desktop | `Users` and `useDemoRole`; invite button | Expected invite button was not found | Stale assertion; backend has no invite route | Assertion now checks invite action remains hidden and role access is denied. Passes. |
| 10 | Restricted role, mobile | Same | Same | Stale assertion | Same correction. Passes. |
| 11 | Constitution PDF, desktop | `LegalDocumentLibrary` article; static PDF fixture | Strict-mode locator found two Constitution headings | Ambiguous locator matched official edition and supplied copy | Scope locator to article containing `copie fournie`; verify URL, MIME, name and PDF bytes. Passes. |
| 12 | Constitution PDF, mobile | Same | Same | Ambiguous locator | Same correction; HEAD/GET, MIME and PDF bytes pass. |

## Final full run

`npm.cmd run test:e2e`: **51 passed, 8 failed, 5 skipped** (64 total). The eight remaining failures are the four admin scenarios above in two viewports. Their traces show `Votre session a expire. Reconnectez-vous.` and no network request was sent. These are not Nest 404 responses or real HTTP failures.

The phase is **incomplete** for browser -> real Supabase Auth -> Nest. See `20_E2E_TRACEABILITY.md` for prerequisites and hosting options. Backend/PostgreSQL evidence is separate in `18_BACKEND_E2E_RESULTS.md`.
