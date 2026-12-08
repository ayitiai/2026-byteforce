# JuriPredict AI — Frontend Quality: Final Report

Date: 2026-12-08 · Branch: `fix/jury-p0` (base `fb141f7`) · Scope: `frontend/` · Nothing was committed, pushed or deployed.
Baseline and defect IDs: [JURIPREDICT_FRONTEND_QUALITY_AUDIT.md](JURIPREDICT_FRONTEND_QUALITY_AUDIT.md).

Result legend: **PASS** executed and passed · **FAIL** executed and failed · **BLOCKED** cannot be executed here (missing service or environment) · **NOT TESTED** possible in principle, not done.

## 1. Initial assessment

Mature hackathon frontend: route-level code splitting, a token-based theme, a strict HTTP client, honest mock policy, i18n (fr/ht), 290 unit tests, Playwright e2e. Lint was clean and production dependencies had 0 known vulnerabilities. No horizontal overflow on 108 route/viewport combinations. The main weakness was resilience. Any render or chunk failure produced a blank page. The PWA claimed an offline shell it could not deliver, and had no update lifecycle. A misconfigured production build also showed a blank page. No P0 issue was found.

## 2. Defects and outcome

| ID | Sev. | Defect | Outcome |
| --- | --- | --- | --- |
| D-01 | P1 | No error boundary: blank page on render or chunk failure | **Fixed**: `RouteErrorBoundary` at root, in the app shell and in the public layout |
| D-02 | P1 | Offline reload blank after first visit | **Fixed**: build-generated precache of the entry graph + shell/chat chunks; `ignoreVary` for hashed assets |
| D-03 | P1 | Build with local/IP/http API URL succeeds, then blank page | **Fixed**: same validation at build time; fails on CI/Vercel, warns locally |
| D-04 | P2 | No update lifecycle, unpruned asset cache, HTML cacheable as JS | **Fixed**: per-build cache names, waiting worker + user-accepted update, one guarded reload, HTML never stored as an asset |
| D-05 | P2 | No offline fallback page | **Fixed**: `public/offline.html` (no script, CSP-safe), precached |
| D-06 | P2 | CLS 0.575 on `/ressources` (footer jump) | **Fixed**: 0.014 |
| D-07 | P2 | Render-blocking Google Fonts stylesheet | **Fixed**: preload + attached from JS (CSP-safe). Self-hosting still recommended |
| D-08 | P2 | No visible `h1` on auth pages below 1024 px | **Fixed** |
| D-09 | P2 | Admin e2e broken by the developer's Supabase `.env` | **Partly fixed**: the e2e server now blanks Supabase; the access tests pass. The data tests then expose D-17 |
| D-10 | P3 | Generic tab title on most routes | **Fixed**: `useDocumentTitle` on 9 pages |
| D-11 | P3 | Two `h1` on `/base-juridique` | **Fixed** |
| D-12 | P3 | Touch targets < 44 px | **Fixed on `pointer: coarse`**: `Button` sm 40 / md 44, sidebar items 44, home send 44, engine and corpus selectors 44. Resource filter chips (38 px) unchanged |
| D-13 | P3 | Offline notice only in the app shell | **Fixed**: shared `AppStatusBanner` in both layouts |
| D-14 | P3 | No Open Graph metadata / robots.txt | **Fixed**: static OG/Twitter tags; `robots.txt` disallows app, admin and callback routes |
| D-15 | P2 | CSP is Report-Only | **Fixed in parallel** by commit `190d72a` (SEC-02, enforced CSP). Re-checked: these changes add no inline script; fonts, `offline.html` and the service worker fit the enforced policy |
| D-16 | P3 | Plain-text conversations and session in `localStorage` | **Partly addressed in parallel** by `190d72a` (SEC-03: local data tied to the account, erased when another account signs in). Plain-text storage itself remains a product decision |
| D-17 | P2 | *(new, pre-existing)* `e2e/admin.spec.js` data tests expect token-less demo data, but `admin/core/resources.js` (unchanged since the initial import) refuses to call the API without a Supabase token ("Votre session a expiré") | **Not changed**: the fix is either a test fixture that signs in, or a reviewed decision about demo reads. Weakening the auth check to make a test pass was ruled out |

## 3. PWA improvements

- **Service worker** (`public/sw.js`): per-build `jp-shell-<hash>` / `jp-assets-<hash>` caches; old `jp-*` caches deleted on activation. Navigations are network-first with a 6 s fallback to the cached shell, then `offline.html`. Hashed assets are cache-first and never stored if the server answers HTML. Never cached: `/api/`, `/auth`, `/resources/` (legal PDFs), requests with an `Authorization` header, other origins (API, Supabase, fonts).
- **Precache**: generated at build time by `serviceWorkerBuild` in `vite.config.js`, with no new dependency: 35 files, 628 kB raw (heavy optional chunks such as PDF export are excluded).
- **Updates** (`src/lib/pwa.js`, `components/pwa/AppStatusBanner.jsx`): no `skipWaiting` at install. The banner offers « Mettre à jour » / « Plus tard » and is disabled while an answer is being generated. Only the tab that asked reloads, once. Foreground tabs check for a new version at most every 30 min.
- **Offline**: banner on every layout; an unvisited page offline says so, with a reload action; `offline.html` explains (fr + ht) that no answer is produced offline.
- Manifest and icons were already valid (192, 512, maskable 512, apple-touch 180) and are now verified by a test.

## 4. Responsive improvements

The baseline already had no horizontal overflow; the new `e2e/responsive.spec.js` locks this in (12 routes × 9 viewports, including 812×375 landscape). Changes: touch-only target sizes (D-12), the public loader reserves the viewport height (D-06), and the error and status screens are fluid and wrap at 320 px.

## 5. Accessibility improvements

One `h1` per page on auth pages and `/base-juridique`; descriptive tab titles; error screens use `role="alert"` with a real heading; status banners use `role="status"`; 44 px touch targets on coarse pointers; every new string has a Creole translation.

## 6. Performance (lab, production build, 375 px, 4× CPU, 1.6 Mbps / 150 ms, one run each)

| Route | LCP before → after | CLS before → after | JS before → after |
| --- | --- | --- | --- |
| `/` | 2 060 → 2 060 ms | 0.024 → 0.024 | 120 → 125 kB |
| `/assistant` | 2 716 → 2 816 ms | 0 → 0 | 166 → 193 kB |
| `/ressources` | 1 696 → 2 924 ms | **0.575 → 0.014** | 142 → 146 kB |

How to read this:
- The `/ressources` LCP rise is a measurement effect of the CLS fix: before, the early-painted footer counted as the largest paint; now the LCP is the page content itself.
- The entry chunk grew 13.8 kB raw (~4–5 kB gzip) because the public layout's banner reads the conversations store, so an update is never applied while an answer is being written.
- Single runs vary by about ±10–20 %.
- Lighthouse: **BLOCKED** (the npm registry timed out from this machine, so the CLI could not be installed). No Lighthouse score is claimed.

## 7. Security observations

No secrets in the bundle (only the public Supabase URL/anon key). No raw-HTML rendering. `npm audit --omit=dev`: 0. The service worker's network-only rules are covered by a test (`pwa.spec.js`). The error boundary logs only the error name and message. The CSP is now enforced and shared-device data is handled by the parallel security commit `190d72a`. Open item: D-07 follow-up (self-host fonts so no third party gets visitor IPs).

## 8. Test execution results

| Suite | Result |
| --- | --- |
| `npm run lint` (oxlint) | **PASS** (0 findings) |
| `npm test` (Vitest) | **PASS**: 53 files, 315 tests (290 before + 25 new) |
| `npm run build` | **PASS** (warns locally about the `.env` API URL, by design) |
| Build check with a local URL and `VERCEL=1` | **PASS** (build refused) |
| `npm run test:pwa` (manifest, offline after one visit, unvisited page offline, offline page, cache exclusions, lab perf ×3) | **PASS**: 8/8. Before the fixes: 4/8 |
| `e2e/responsive.spec.js` (108 cases) | **PASS**: 108/108 |
| Existing e2e: chat, analysis, layout, legal documents (desktop + Pixel 7) | **PASS** (43 passed, 5 skipped by design, run at 2 workers). In one run with the 108-case matrix at 4 workers, `chat.spec` "sends a message" and `layout.spec` "/base-juridique" timed out under load; they pass when re-run |
| `e2e/admin.spec.js` | **FAIL**: 8 data tests (D-17, pre-existing); **PASS**: 8 access, theme, drawer and not-found tests (they all failed before D-09) |
| Real backend: AI answers, citations, search | **BLOCKED** (no backend available); UI covered by the existing mocked-HTTP unit tests, all passing |
| Supabase sign-in/out, session persistence | **BLOCKED** (no test project) |
| SW update with a real second deploy in a browser | **NOT TESTED**: the update flow is unit-tested with fake registrations |
| iOS Safari, Firefox, real devices, on-screen keyboard over the composer, screen readers | **NOT TESTED** |
| Install prompt on HTTPS | **BLOCKED** (needs the deployed site); install logic is unit-tested |

## 9. Remaining limitations

D-17 above, and the plain-text local storage part of D-16. Resource filter chips are 38 px. Fonts are still loaded from Google. The precache does not include other lazy pages (they are cached after a first visit). The Control Center has its own shell and does not show the update banner. Production readiness is **not** claimed: the backend, sign-in and a real redeploy have not been exercised.

## 10. Files

Created: `docs/audits/JURIPREDICT_FRONTEND_QUALITY_AUDIT.md`, `docs/audits/JURIPREDICT_FRONTEND_FINAL_REPORT.md`, `e2e/responsive.spec.js`, `e2e-pwa/pwa.spec.js`, `e2e-pwa/performance.spec.js`, `playwright.pwa.config.js`, `scripts/serve-pwa-test.mjs`, `public/offline.html`, `public/robots.txt`, `src/components/ui/RouteErrorBoundary.jsx` (+ test), `src/components/pwa/AppStatusBanner.jsx` (+ test), `src/lib/appErrors.js`, `src/lib/fonts.js` (+ test, which also covers the title hook), `src/hooks/useDocumentTitle.js`, `src/services/apiBaseUrl.js`.

Modified: `public/sw.js`, `vite.config.js`, `index.html`, `package.json` (`test:pwa` script), `playwright.config.js`, `scripts/run-e2e.mjs`, `CLAUDE.md`, `src/main.jsx`, `src/App.jsx`, `src/lib/pwa.js`, `src/lib/i18n.ht.js`, `src/services/config.js`, `src/components/shell/AppShell.jsx`, `src/components/shell/Sidebar.jsx`, `src/components/layout/Layout.jsx`, `src/components/ui/Button.jsx`, `src/components/chat/EngineSelector.jsx`, `src/components/chat/CorpusSelector.jsx`, and the pages `AboutPage`, `AuthPage` (+ test), `HomePage`, `LegalNoticePage`, `LibraryPage`, `NotFoundPage`, `RessourcesPage`, `SearchPage`, `SkillsPage`, `SupportPage`.

## 11. Dependencies

None added or removed.

## 12. Recommended next steps

1. Decide D-17: give the admin e2e a signed-in fixture (preferred) or a reviewed rule for token-less demo reads.
2. On the deployed site, test install and an update between two deploys, and watch the browser console for CSP violations.
3. Self-host Inter/Manrope (also makes typography identical offline).
4. Add axe-core to the Playwright suite and run Lighthouse in CI where the registry is reachable.
5. Run the chat flow against the real backend on a phone (keyboard, long answers, many citations).
