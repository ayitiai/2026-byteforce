# JuriPredict AI — Frontend Quality Audit (baseline)

Date: 2026-12-08 · Branch: `fix/jury-p0` (base commit `fb141f7`) · Scope: `frontend/` only.
This is the state **before** any correction (at `fb141f7`; the later security commit `190d72a` enforced the CSP, see D-15). Fixes and the after-measurements are in
[JURIPREDICT_FRONTEND_FINAL_REPORT.md](JURIPREDICT_FRONTEND_FINAL_REPORT.md).

Status legend: **Confirmed** = reproduced or measured during this audit · **Code** = established by reading the code, not reproduced in a browser · **Not tested** = could not be exercised here.

## How the audit was run

| Check | Tool | Conditions |
| --- | --- | --- |
| Lint, unit tests, build | `npm run lint`, `npm test`, `npm run build` | Local Node, Windows 10 |
| Functional regression | Existing Playwright suite (`e2e/`, desktop Chrome + Pixel 7) | Vite dev server, API unreachable (`127.0.0.1:9`), mocks off |
| Responsive | New `e2e/responsive.spec.js`: 12 routes × 9 viewports (the 8 required sizes + 812×375 landscape) | Same dev server; checks document width and lists any visible element outside the viewport |
| Accessibility | Scripted DOM scan at 375 px with touch emulation (names, labels, alt, heading order, h1, titles, control sizes) + code reading | No axe-core in the project; not added |
| Performance | New `e2e-pwa/performance.spec.js` on a production build: 375 px, 4× CPU slowdown, 1.6 Mbps / 150 ms | Lighthouse could not be installed: the npm registry timed out from this machine |
| PWA | New `e2e-pwa/pwa.spec.js` on a production build (`vite preview`, service workers allowed) | Chromium only |
| Dependencies | `npm audit --omit=dev` | — |

**Not available:** the backend (NestJS / FastAPI), Supabase sign-in, real devices, Safari/iOS, Firefox, a deployed HTTPS URL. Every integration that needs them is marked *Not tested*.

## A. Executive summary

The frontend is in better shape than a typical hackathon codebase. It already has route-level code splitting, a token-based theme, a strict HTTP wrapper, an honest mock policy, a focus-trapping dialog system, skip links, reduced-motion handling, i18n (French / Haitian Creole), 290 unit tests and a Playwright suite. Lint is clean and the production dependencies have no known vulnerabilities. **No horizontal overflow** was found on any of the 108 route/viewport combinations.

The weak point is **resilience**: nothing catches a rendering failure. There is no error boundary, so any render error or failed lazy-chunk download (offline, or after a deploy) leaves a blank white page. The service worker advertises an offline shell but does not deliver one: after a first visit, reloading offline gives a blank page. It also has no update lifecycle. A production build configured with a local API URL builds "successfully" and then shows a blank page. Smaller issues: one large layout shift (CLS 0.575 on `/ressources` on mobile), a render-blocking third-party font stylesheet, a missing visible `h1` on the sign-in pages on phones and tablets, generic page titles, and some touch targets under 44 px.

## B. Architecture findings

**Verified stack:** React 19.3, Vite 8 (Rolldown), Tailwind CSS 4.3, React Router 7.18 (`BrowserRouter` + `<Routes>`), Zustand 5 (persisted preferences, conversations, library), TanStack Query 5, lucide-react, Supabase JS 2 (loaded on demand). Plain JavaScript/JSX by decision. Tests: Vitest + Testing Library (jsdom), Playwright. Lint: oxlint. Deployment: Vercel (`vercel.json`, SPA rewrite, security headers).

Strengths (confirmed):
- Every route except `/` is `React.lazy`; Supabase, the Creole dictionary, PDF/DOCX export and the Control Center are separate chunks. The entry chunk is 330 kB raw / 104 kB gzip: React, router, the home page and its resource catalogue.
- A single HTTP client (`services/http.js`) adds the bearer token, timeouts and French error messages; components never call `fetch` directly.
- Two layouts (public `Layout`, app `AppShell`) with a documented token system (`styles/tokens.css`) and shared UI primitives (`Button`, `IconButton`, `Dialog`, `Menu`, `Toaster`, `EmptyState`, `PageLoader`).
- The existing PWA (`public/sw.js`, `src/lib/pwa.js`) already excludes `/api/`, `/auth`, `/resources/` and other origins from caching. It has an install prompt, iOS instructions and an online/offline store.

Weaknesses:
- No React error boundary in the whole tree (see D-01).
- The service worker's precache list is hand-written, and its cache names never change between deploys (see D-02, D-04).
- The production API URL guard (`services/config.js`) runs only in the browser, at startup (see D-03).
- No duplicate components or dead routes beyond the documented legacy `/resultat` (kept on purpose, see `docs/REMEDIATION.md`). No refactoring is warranted.

## C. UI/UX findings

The visual identity (navy `#0B1930`, brand blue `#2457E6`, teal `#12C7B0`, Inter/Manrope) is consistent across public pages and the app shell. Typography, spacing and buttons follow shared primitives. Loading states (`PageLoader`, the elapsed-time indicator in chat), empty states (`EmptyState`), error states (explicit API errors, never invented answers) and the offline banner in the app shell all exist.

Defects: D-01 (blank screen instead of an error state), D-06 (footer jump while a page loads), D-12 (small touch targets), D-13 (no offline notice on public pages). Each is detailed in §I.

## D. Responsive findings

`e2e/responsive.spec.js`, 12 routes (`/`, `/ressources`, `/a-propos`, `/avertissement-juridique`, `/support`, `/connexion`, `/inscription`, `/assistant`, `/base-juridique`, `/bibliotheque`, `/skills`, an unknown URL) × 320×640, 375×812, 430×932, 600×900, 768×1024, 1024×768, 1366×768, 1920×1080, 812×375: **108/108 without horizontal overflow** (Confirmed). The existing `layout.spec.js` also guards that the shell never scrolls the window.

Not tested: a real on-screen keyboard over the composer (iOS/Android), conversations with long answers and many citations (no backend), and the `/admin` Control Center matrix (it needs a configured role).

## E. Functional findings

| Area | Result |
| --- | --- |
| Unit tests | 49 files, **290/290 pass** |
| E2E (chat, analysis, layout, legal documents) | **35 pass**, 5 skipped by design |
| E2E Control Center (`admin.spec.js`) | **16 fail** on this machine. Cause: the local `.env` configures Supabase, which (by design) disables the development-only demo access, so the tests land on sign-in. Test-isolation defect D-09, not an app defect. |
| AI question → answer, citations, sign-in/out, session persistence | **Not tested** against real services (no backend, no Supabase test project). The UI paths are covered by unit tests with mocked HTTP (`chat.test.js`, `LegalAnswer.test.jsx`, `auth.test.js`). |
| Navigation, 404, deep links, browser back | Pass (e2e `chat.spec.js`, `layout.spec.js`, responsive matrix) |

## F. Accessibility findings

Confirmed good: `lang` is set and follows the interface language; skip links in both layouts; visible 3 px focus ring (3:1 contrast token); every visible button, link and form field scanned has an accessible name or label; no image without `alt`; heading levels are never skipped; `prefers-reduced-motion` is honoured globally (`tokens.css`); dialogs trap and restore focus.

Defects: D-08 (no visible `h1` on the auth pages below 1024 px), D-10 (generic titles), D-11 (two `h1` on `/base-juridique`), D-12 (touch targets). Not tested: screen readers (NVDA/VoiceOver), and a full colour-contrast audit (needs axe or Lighthouse).

## G. Performance findings

Production build, lab conditions above (one run each, so expect ±10–20 % variance):

| Route | LCP | CLS | JS transferred | CSS | Requests |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/` | 2 060 ms | 0.024 | 120 kB | 14 kB | 8 |
| `/assistant` | 2 716 ms | 0 | 166 kB | 14 kB | 39 |
| `/ressources` | 1 696 ms | **0.575** | 142 kB | 14 kB | 24 |

- D-06: the `/ressources` shift is 0.56 from a single source: the site footer. The page chunk arrives after the first paint and pushes the footer from y=357 out of the viewport. Every public lazy page is exposed to it.
- D-07: the Google Fonts stylesheet is render-blocking in `<head>`. From this machine `fonts.googleapis.com` took about 5 s to answer (`curl`), and during that time nothing is painted. It is also a third-party request that discloses visitors' IP addresses.
- The bundle split is sound; no further code-splitting is justified by these numbers. Lighthouse scores were **not measured** (tool unavailable).

## H. Security findings (frontend scope)

| ID | Finding | Severity | Status |
| --- | --- | --- | --- |
| S-1 | Assistant answers are rendered by a custom Markdown renderer that only creates React elements; links go through `safeExternalUrl` (http/https only). No `dangerouslySetInnerHTML` in app code. | — (strength) | Confirmed (code) |
| S-2 | Service worker never caches `/api/`, `/auth`, `/resources/` or other origins (the API and Supabase are other origins). | — (strength) | Confirmed (`pwa.spec.js`) |
| S-3 | `npm audit --omit=dev`: 0 vulnerabilities. | — | Confirmed |
| S-4 (D-15) | The Content-Security-Policy in `vercel.json` is **Report-Only**, so it does not block anything. | P2 | Confirmed (config) |
| S-5 (D-16) | Conversations are stored in plain text in `localStorage` (`juripredict.conversations.v1`) when history is on, and the Supabase session lives in `localStorage` (library default). Documented product choices, not a cache leak. On a shared device the next user of the browser profile can read them. | P3 | Confirmed (code) |
| S-6 (D-04) | The service worker can store an HTML page under a JS asset URL: Vercel rewrites a missing `/assets/*` file to `index.html` with status 200, and `sw.js` caches any `ok` response. No personal data is involved, but the broken entry persists because the cache name never changes. | P2 | Code |

## I. Prioritized defect registry

| ID | Sev. | Category | Description | Route / component | Reproduction | Recommended correction | Validation test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D-01 | P1 | Reliability | No error boundary: a render error or a failed lazy-chunk download unmounts the whole app (blank page). | All routes; `App.jsx`, `AppShell.jsx`, `Layout.jsx` | Production build, visit `/`, go offline, open `/a-propos` → blank page. **Confirmed.** | Route-level error boundaries with an honest, actionable message (offline / new version / unexpected error) and a reload action. | `pwa.spec.js` › "a page never opened before…"; unit test of the boundary |
| D-02 | P1 | PWA | The offline shell is incomplete: only `index.html` and the icons are precached. The entry JS/CSS is cached only if requested after the SW took control, so after a first visit an offline reload is blank. | `public/sw.js` | Production build, open `/assistant` once, go offline, reload → blank. **Confirmed.** | Precache the hashed entry chunk graph (plus the shell and chat chunks), generated at build time. | `pwa.spec.js` › "after one visit, the assistant opens offline…" |
| D-03 | P1 | Config | A production build with a local, IP or `http` API URL builds without error but throws in `config.js` at startup → blank page. | `services/config.js`, build | `vite build` with the local `.env` → preview shows an empty page (`pageerror`). **Confirmed.** | Run the same validation at build time: fail the build on CI/Vercel, print a loud warning locally. | Build with a local URL and `VERCEL=1` → build fails |
| D-04 | P2 | PWA | No update lifecycle: a new SW calls `skipWaiting()` at install and silently takes over open tabs; there is no "update available" notice; `jp-assets-v1` is never renamed or pruned (it grows every deploy and can keep an HTML page cached as JS). | `public/sw.js`, `lib/pwa.js` | Code review. | Versioned caches per build, waiting worker + user-initiated update (never during a pending answer), single guarded reload, HTML never cached as an asset. | Unit tests for the update flow; cache-content assertions |
| D-05 | P2 | PWA | No offline fallback page: an offline navigation with no cached shell gets the browser's error page. | `public/sw.js` | Cache listing in `pwa.spec.js`. **Confirmed.** | Static `offline.html`, precached, served when no shell is available. | `pwa.spec.js` › "the offline page is available…" |
| D-06 | P2 | Performance (CLS) | The footer jumps when a public page chunk arrives: CLS 0.575 on `/ressources` (375 px). | `Layout.jsx` Suspense fallback | `performance.spec.js`. **Confirmed.** | Fallback reserves the viewport height so the footer starts below the fold. | `performance.spec.js` (CLS < 0.25 assertion, target < 0.1) |
| D-07 | P2 | Performance / privacy | Render-blocking third-party font stylesheet in `<head>`. | `index.html` | Markup + ~5 s `curl` to Google Fonts from this machine. **Confirmed (cause), impact network-dependent.** | Load the font stylesheet without blocking render (`font-display: swap` fallback text first). Self-hosting is the follow-up. | Production `index.html` has no blocking third-party stylesheet |
| D-08 | P2 | Accessibility | Below 1024 px the sign-in and sign-up pages expose no `h1`: the only `h1` is in the hidden marketing panel; the visible title is an `h2`. | `/connexion`, `/inscription`; `AuthPage.jsx` | DOM scan at 375 px. **Confirmed.** | The form title becomes the `h1`; the panel slogan becomes a paragraph. | `AuthPage.test.jsx` heading assertion |
| D-09 | P2 | Test infrastructure | The admin e2e (16 tests) fails whenever the developer's `.env` configures Supabase. | `playwright.config.js`, `scripts/run-e2e.mjs` | `npx playwright test` with Supabase in `.env`. **Confirmed.** | Blank the Supabase variables in the e2e web server, as is already done for the API URL. | `admin.spec.js` passes with the same `.env` |
| D-10 | P3 | A11y / SEO | 10 of 12 routes keep the generic title "JuriPredict AI — Droit haïtien" (WCAG 2.4.2). | Public, auth and shell pages | DOM scan. **Confirmed.** | A `useDocumentTitle` hook per page. | Unit test of the hook; e2e title check |
| D-11 | P3 | Accessibility | `/base-juridique` has two `h1` (shell header + page title). | `SearchPage.jsx` | DOM scan. **Confirmed.** | Page title becomes `h2` under the shell's `h1`. | DOM scan |
| D-12 | P3 | Touch | Controls under 44 px on touch screens: sidebar items 36 px, `Button` `sm` 32 / `md` 40 px, home send 36 px, engine and corpus selectors 36 px, resource chips 38 px. WCAG 2.2 AA 2.5.8 (24 px minimum) is met. | `Sidebar.jsx`, `Button.jsx`, `HomePage.jsx` | DOM scan with touch emulation. **Confirmed.** | Grow them on `pointer: coarse` only, as `IconButton` already does. | Mobile (Pixel 7) e2e project still passes |
| D-13 | P3 | PWA / UX | The offline notice only exists inside the app shell; public pages say nothing. | `Layout.jsx` | Code. | Shared offline/update banner in both layouts. | `pwa.spec.js` + unit test |
| D-14 | P3 | SEO | No Open Graph / Twitter metadata, no `robots.txt` to keep private app routes out of indexes. | `index.html`, `public/` | Code. | Add static OG metadata and a `robots.txt` disallowing app and admin routes. | Build output contains both |
| D-15 | P2 | Security | CSP is Report-Only. | `vercel.json` | Config. | Collect reports on the deployed site, then switch to enforcing. **Not changed here**: it needs the deployed site to verify. | — |
| D-16 | P3 | Privacy | Plain-text conversations and the session in `localStorage`. | stores, Supabase | Code. | Product decision: offer "clear this device" on sign-out; keep history opt-out. **Not changed.** | — |

No P0 defect was found: there is no secret in the bundle (only the public Supabase anon key and URLs), no personal data in Cache Storage, and no disabled auth check.
