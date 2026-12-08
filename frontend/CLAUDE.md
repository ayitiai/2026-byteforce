# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

JuriPredict AI — hackathon prototype frontend for exploring Haitian law (Constitution, Code pénal first) via a RAG backend. This repo is **frontend only**: React 19 + Vite + Tailwind CSS v4 + React Router 7 + Zustand + TanStack Query + lucide-react, **plain JavaScript/JSX (no TypeScript, by decision)**. The backend is a separate FastAPI project, not yet delivered. All UI copy and user-facing error messages are in French.

The app is being rebuilt as a full conversational platform in milestones; the audit, parity matrix and milestone status live in [docs/AUDIT-UX.md](docs/AUDIT-UX.md).

## Commands

```bash
npm run dev        # Vite dev server
npm run lint       # oxlint (.oxlintrc.json)
npm run build      # production build to dist/
npm test           # Vitest (jsdom), src/**/*.test.{js,jsx}
npx vitest run src/lib/search.test.js        # single file
npx vitest run -t "groups the history"       # single test by name
npm run test:e2e   # Playwright, e2e/ — starts its own Vite server on :5180 (desktop + mobile projects)
npm run test:pwa   # Playwright, e2e-pwa/ — builds (scripts/serve-pwa-test.mjs) and checks service worker, offline, manifest, lab perf
```

Before finishing a change, run lint, `npm test` and `npm run build`; run e2e for shell/chat flow changes.

## Configuration

Env vars (template in `.env.example`, read in `src/services/config.js`; bundled into the browser — never put secrets here):
- `VITE_API_BASE_URL` — backend base URL (falls back to the former `VITE_API_URL`), default `http://localhost:8000`. All endpoints are under `/api/v1`.
- `VITE_USE_MOCKS` — simulation is **opt-in and only with the exact string `'true'`**, for every service including the assistant (`mocks.js` → `mockAnswer`); any other value (including absent) disables it. A production build always ignores `'true'`. Simulated answers carry `demo: true` and a « Réponse de démonstration » badge. Playwright runs with it set to `'false'`.
- `VITE_AVAILABLE_JURISDICTIONS` — comma-separated codes whose corpus is integrated (default `HT`); others are shown but not selectable.
- `VITE_AVAILABLE_ENGINES` — deployed answer engines (default `rag-fr,rag-ht,pretrained`); others show as « bientôt disponible ».
- `VITE_AVAILABLE_CORPORA` — searchable corpora (default `GLOBAL_MULTI_CORPUS_RAG`, i.e. global search only); `CONSTITUTIONAL_RAG`, `PENAL_RAG` enable targeted search. `GET /api/v1/corpora` overrides it when it answers.
- `VITE_VOICE_ENABLED` — `'true'` enables voice conversations (needs `POST /api/v1/voice/session` and a registered adapter); otherwise the voice panel shows a "not connected" state.
- `VITE_DOCUMENT_ANALYSIS` — document attachments (PDF/DOCX/TXT/MD) are on unless `'false'`; the jury demo turns them off.
- `VITE_ADMIN_REQUIRE_MFA` — the Control Center requires a verified TOTP factor unless set to `'false'`.
- `VITE_SUPPORT_EMAIL` (default `support@juripredictai.com`) and `VITE_SUPPORT_EMAIL_ACTIVE` — the `/support` page (`/contact` redirects there) has no email API: its form (`lib/supportMessage.js`) prepares a `mailto:` message sent from the visitor's own mail app. Until `VITE_SUPPORT_EMAIL_ACTIVE` is `'true'`, the page says the mailbox is not active yet and points to the social accounts (`data/socialLinks.js`, brand marks in `layout/SocialLinks.jsx`, also in the footer « Informations » column).

## Architecture

- **Two layouts** ([src/App.jsx](src/App.jsx)): public content pages (`/`, `/ressources`, `/a-propos`, `/avertissement-juridique`) use `components/layout/Layout.jsx` (header + `SiteFooter`, the window scrolls); the app (`/assistant`, `/assistant/c/:conversationId`, `/base-juridique[/:id]`, `/resultat`) renders inside `components/shell/AppShell.jsx` (sidebar + per-page header, fixed `h-dvh`, inner scroll containers). Auth pages are standalone. All routes except `/` are `React.lazy`-loaded; tests rendering `<App />` must `await findBy…` before querying.
- **Shell scroll containers must be `relative`**: in the `h-dvh` shell, any `overflow-y-auto` element without a positioned ancestor lets `absolute` descendants (`sr-only` text, icons) be laid out against the page, which extends the document and makes the window scroll into a blank area. `e2e/layout.spec.js` guards this.
- **Legal resources** ([src/data/legalResources.js](src/data/legalResources.js), taxonomy in [src/data/resourceTaxonomy.js](src/data/resourceTaxonomy.js), filtering/URL params in [src/lib/resourceFilters.js](src/lib/resourceFilters.js)): every entry has country/region, domains, type, languages, audience, organization, URL and a verification `status`. Only add URLs you have actually checked; `link-checked` requires a `checkedAt` date, `unverified` requires `checkedAt: null` and a `note`; nothing is `validated` until a legal reviewer signs off. `resourceFilters.test.js` enforces this. Never present one country's law as applying in another (region filters keep federal + provincial/state resources).
- **Corpus, RAGs and engines** ([src/lib/engines.js](src/lib/engines.js)): the RAG corpus is the Haitian Constitution, Code pénal, Code civil and Code fiscal. There are two RAGs, selected by the answer language (`language: "fr" | "ht"`, from the `responseLanguage` preference `fr-FR` / `ht-HT`), and a pre-trained mode without retrieval (`engine: "rag" | "pretrained"`). Users only see the commercial names **Pro** (`rag`) and **Standard** (`pretrained`): never show « RAG » or « pré-entraîné » in the UI, those terms stay in code, the API contract and docs. `EngineSelector` (assistant header, four short choices) and Settings set both; jurisdictions are chosen in Settings only. Keep the assistant minimal: greeting + composer on the welcome screen, no explanatory text in the input bar or header menu. Pre-trained answers carry no citations and always show a « not grounded in documents » notice. Jurisdictions are limited to Haïti (main) + France, États-Unis, Canada (comparative) and international instruments — do not add other countries.
- **Multi-corpus search** ([src/lib/corpora.js](src/lib/corpora.js), store `stores/corpora.store.js`, selector `chat/CorpusSelector.jsx` in the composer toolbar, Pro only): the `corpusSelection` preference (`{ mode: 'global' | 'targeted', corpora }`) becomes `search_mode` + `corpora` on `/answers`; unavailable corpora are dropped before sending. Availability comes from discovery or config only, never assumed. Corpus ids (`*_RAG`) are never displayed, only labels. Answers keep `corporaUsed`, `warnings`, `partial`, `requestId`; sources show corpus, version, legal status (never inferred), page and a details dialog (`SourcePreview`) where each date type keeps its label and `relevance_score` is labeled technical. Backend URLs go through `safeExternalUrl` (http(s) only).
- **HTTP**: every call goes through [src/services/http.js](src/services/http.js) (`apiRequest`, `ApiError.kind`): Supabase bearer token when signed in, timeout, abort, French messages; server `detail` only for 4xx. The admin client (`admin/core/resources.js`) keeps its own wrapper.
- **Loading and unknown URLs**: lazy routes show `ui/PageLoader.jsx` while their chunk loads (never a blank screen); `*` renders `pages/NotFoundPage.jsx`.
- **Theming**: tokens in [src/styles/tokens.css](src/styles/tokens.css) are scoped to `[data-theme]`, which only the AppShell root sets; `index.css` maps them to Tailwind colors (`bg-surface`, `text-fg-muted`, `border-line`, `bg-primary`…). Use these in shell code, never raw slate/white. Only `/resultat` is still wrapped in `ShellPage legacy` (hard-coded light colors, forced to `data-theme="light"`); `/base-juridique` uses the tokens. `IconButton` takes a `tone` (`default`, `primary`, `secondary`, `inverse`, `danger`, `muted`) instead of `!important` color overrides, and grows to 44px on touch screens (`pointer-coarse`). `LegalDisclaimer` takes `tone="dark" | "light" | "themed"` to match its surface.
- **Floating UI** (`components/ui/`: Menu, Tooltip, Dialog, Toaster) portals into an overlay root inside the themed shell via `OverlayRootContext` so tokens apply and scroll containers don't clip. Dialog handles focus trap/restore; nested dialogs stop key propagation.
- **State** (`src/stores/`, Zustand): `preferences` (persisted, `juripredict.preferences.v1`, migrates legacy `juripredict.settings.v1`), `conversations`, `ui` (transient: drawer, dialogs, search), `toast`. The conversations store persists to **`juripredict.conversations.v1` in the same array format as the old assistant page** — keep that format compatible; it skips writing if the stored data failed to load and removes it when the `history` preference is off.
- **Chat flow** ([src/hooks/useChat.js](src/hooks/useChat.js)): `sendMessage` / `regenerate` / `stopGeneration` are plain functions over the stores, with AbortControllers kept outside React so requests survive navigation. Pending/error state is per conversation. `ChatPage` is keyed by conversation id so drafts/scroll reset on switch. Attachments are sent as multipart but only their metadata is stored.
- **Ephemeral conversations**: `/assistant?ephemere=1` starts one; the conversation carries `ephemeral: true`, stays in memory only (filtered out of `persistConversations`, the sidebar, search and exports), sends `ephemeral: true` to the API, has no share, save or voice actions, and is erased by `purgeEphemeralConversations` when AppShell sees the route change. The `ephemeralPersonalization` preference decides whether `preferences` are sent.
- **Library and Skills**: `stores/library.store.js` keeps saved answers and sources in `juripredict.library.v1` (browser only). `data/skills.js` holds the how-to guides of `/skills`; they teach how to use the tool and must not contain legal rules. A skill opens the assistant through `navigate('/assistant', { state: { prompt } })`.
- **Voice**: dictation (`hooks/useDictation.js`) uses the browser Web Speech API and only fills the draft. Voice conversations (`hooks/useVoiceConversation.js`, panel `chat/VoiceConversation.jsx` mounted once in AppShell via `ui.voiceSession` so it survives navigation) get a session from `services/voice.js`, then hand off to the provider adapter registered in `lib/voiceAdapters.js`. The one provider wired is `juripredict-pipeline` (`lib/pipelineVoiceAdapter.js`): server transcription → regular `/answers` RAG → server voice (browser voice fallback). No speech provider ever writes the answer. Final transcripts are stored as messages with `channel: 'voice'`.
- **Control Center** (`src/admin/`, lazy on `/admin/*`, `data-theme="admin"`, guide in [docs/ADMIN.md](docs/ADMIN.md)): `navigation.js` is the single source of menu, routes and per-route permissions; `core/permissions.js` is the role matrix. The role comes from Supabase `app_metadata` only, never `user_metadata`. Demo access exists only when `import.meta.env.DEV` and Supabase is not configured. Data goes through `createResource` (`core/resources.js`): reads use `admin/mocks/` in mock mode, **writes always throw `BackendNotConnectedError` there**, so training, deployment and indexing are never simulated. Hiding a control is ergonomics only; the API must enforce every permission.
- **Services**: [src/services/chat.js](src/services/chat.js) (`requestAnswer` → `POST /api/v1/answers`, the shared Partie 1 contract: `question`, `jurisdictions`, `language` + optional `conversation_id`, `engine`, `preferences`; response `status`/`answer`/`jurisdictions`/`citations`/`limitations`, shapes in [src/types/api.js](src/types/api.js)) and [src/services/api.js](src/services/api.js) (analyze/search/article/explain with mock fallback). Components never call `fetch` directly.
- `context/` (AnalysisContext) is split in three files to satisfy `react/only-export-components`; same reason non-component helpers live in `.js` files next to components (e.g. `chat/attachments.js`, `ui/overlay.js`).

- **Installable app (PWA)**: `public/manifest.webmanifest`, icons in `public/icons/`, `public/sw.js`, `public/offline.html`, wiring in [src/lib/pwa.js](src/lib/pwa.js) (install prompt, iOS instructions, online state, update lifecycle). The service worker registers in production builds only and never caches `/api/`, `/auth`, `/resources/` (legal PDFs), requests with an `Authorization` header or other origins. The `serviceWorkerBuild` plugin in `vite.config.js` fills `BUILD_VERSION` and `PRECACHE_ASSETS` (entry graph + AppShell/ChatPage/NotFound chunks): keep those placeholders in `sw.js`. A new version waits (no `skipWaiting` at install) until the user accepts it in `components/pwa/AppStatusBanner.jsx` (both layouts, disabled while an answer is pending); only that tab reloads. Installing needs HTTPS (deployed site), not the laptop dev server.
- **Error boundaries**: `ui/RouteErrorBoundary.jsx` wraps the root routes, the AppShell outlet and the public Layout outlet (reset on pathname). A failed lazy chunk is explained as offline or « nouvelle version » (`lib/appErrors.js`) with a reload action; never log props or prompts there.
- **Build-time config check**: `vite.config.js` runs `services/apiBaseUrl.js` on `VITE_API_BASE_URL`; a production build with a local/IP/http URL fails on CI/Vercel and warns locally (that build would show a blank page).
- **Page titles**: public, auth and shell pages call `hooks/useDocumentTitle.js` with a translated label.

## Specification

The team spec « Partie 1 — Frontend » defines the shared contract and deliverables; the spec-to-file mapping (this repo keeps its own file names) is in README-INTEGRATION.md §1. Citations from any source go through `lib/citations.js` `normalizeCitation` (accepts `document`/`article`/`source_url` and legacy `document_title`/`article_number`/`url`). Deployment target: Vercel (`vercel.json`).

## API contracts and domain rules

[README-INTEGRATION.md](README-INTEGRATION.md) is the source of truth for request/response shapes. Update it whenever a consumer's contract changes.

Rules the UI must preserve (they are also acceptance criteria of the rebuild):
- Never fabricate an AI answer, a tool execution, a processing step or a legal source; on backend failure show an explicit error. Simulated data is allowed only through the mock layer and must stay visibly labeled (demo badge, `XXX` article numbers, unverified citations) — never present it as real.
- Every visible control must work or be honestly labeled (local only, needs backend). No dead buttons, no fake share links.
- Keep official legal text visually distinct from AI explanations; qualifications/scenarios are possibilities, not predictions (`high` | `medium` | `low` relevance).
- Don't copy ChatGPT branding, microcopy or its accent color; palette is navy `#0B1930` (`navy`), brand blue `#2457E6` (`brand` / `primary`) and teal accent `#12C7B0` (`info`). Public pages use these named colors from `index.css` `@theme`, never raw `[#hex]` values; the light-theme focus ring is the darker teal `#0a7a6d` (3:1 contrast).
