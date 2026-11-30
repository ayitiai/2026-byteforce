# Phase 8.6.6B - Playwright admin Auth results

## Environment and run result

No Supabase Auth test environment was available. The current frontend E2E runner uses a local demo role and routes selected API requests to Playwright handlers. It does not create or simulate a Supabase session. Because the API client requires a real SDK token before calling `fetch`, the mocked API handlers cannot answer the affected admin requests.

The last full frontend run remains: **51 passed, 8 failed, 5 skipped**. The 8 failures are four admin scenarios, each on desktop and mobile. Their precise analysis is in the table below. No real Supabase login, token, refresh, MFA, or browser-to-Nest request was executed.

| # | Viewport and scenario | Component/API | Observed | Diagnosis | Status |
|---:|---|---|---|---|---|
| 1 | Desktop users list/search | `Users` / `usersApi` | Client alert says session expired; expected row absent | No Supabase SDK session; no HTTP request reached the handler | NOT EXECUTABLE - Auth env |
| 2 | Mobile users list/search | `Users` / `usersApi` | Same client-side 401 before fetch | Same missing session | NOT EXECUTABLE - Auth env |
| 3 | Desktop API error/retry | `ListPage` / connected `usersApi` | Expected mocked 500; received client-side 401 | Test now uses an implemented route, but no bearer was obtained | NOT EXECUTABLE - Auth env |
| 4 | Mobile API error/retry | Same | Same 401 before fetch | Same missing session | NOT EXECUTABLE - Auth env |
| 5 | Desktop training endpoint | `Training` / missing `trainingJobsApi` | Expected mocked 404; received client-side 401 | Auth prevents request; separately, backend route is absent | NOT EXECUTABLE - Auth env; API BLOCKED |
| 6 | Mobile training endpoint | Same | Same | Same two blockers | NOT EXECUTABLE - Auth env; API BLOCKED |
| 7 | Desktop deployment/rollback | `Deployment` / missing `deploymentsApi` | Expected mocked 404; received client-side 401 | Auth prevents request; separately, backend route is absent | NOT EXECUTABLE - Auth env; API BLOCKED |
| 8 | Mobile deployment/rollback | Same | Same | Same two blockers | NOT EXECUTABLE - Auth env; API BLOCKED |

Other initial failures were corrected separately: the restricted-role test no longer expects the unimplemented invitation button, and the PDF locator targets the supplied copy rather than two same-title articles. The PDF checks pass in both viewports. The trace output directory was moved outside Vite's watcher.

## Backend auth evidence is separate

Nest/PostgreSQL tests passed 6 suites/28 tests in an isolated temporary database. The test module replaces `AuthService` with known principals to test HTTP, roles, permissions and AAL guards. That is not Supabase Auth, does not validate a real JWT, and does not prove a browser token reached Nest. No trace contains a real token because no browser session was created.

The five existing Playwright skips remain: 4 cases for the optional backend-integration origin across desktop/mobile and 1 desktop-only scenario on mobile. Their justification is in `17_FRONTEND_E2E_REMEDIATION.md`.

## Outcome

The eight admin cases are **NOT EXECUTABLE**, not proven app defects and not proven successes. Local-only config/preflight preparation is in place, but real Auth must be completed after the local Supabase + Nest test stack is available. See `34_AUTH_E2E_BLOCKERS.md`.
