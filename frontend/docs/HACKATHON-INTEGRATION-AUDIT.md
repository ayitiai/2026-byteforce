# JuriPredict — Hackathon Integration Readiness Audit

**Date:** 2026-11-15 (workspace snapshot)  
**Scope audited:** `frontend/` in the current complete project workspace.  
**Auditor mode:** static audit of accessible artifacts (source, docs, config, git metadata). No live backend/RAG/model/dataset repositories were accessible in this workspace.

> **Important:** This audit makes the frontend and the documented contracts integration-ready. It cannot certify modules that are not present in the audited environment. Items that require access to other repositories, runtime environments, or official hackathon rules are explicitly marked **Unknown / Requires verification**.

---

## 1. Repository inventory

| # | Module (target) | Expected stack | Location audited | Status | Evidence | Notes |
|---|---|---|---|---|---|---|
| 1 | Frontend | React, TypeScript, Tailwind CSS | `frontend/` | **Present (real, active)** | `package.json`, `src/`, `README.md`, docs and tests | Implemented as **React 19 + Vite 8 + Tailwind CSS v4 + React Router 7 + Zustand + TanStack Query**, **plain JavaScript/JSX** (no TypeScript by project decision, see `CLAUDE.md`). Public site, assistant, base juridique, resources, admin Control Center UI, extensive docs and tests. Its former standalone Git history is intentionally not included in the future complete-project repository. |
| 2 | Backend / API orchestrator | NestJS, PostgreSQL, Prisma | **Not found** in `C:\workspace-development` (searched depth 3 for `backend/nest/prisma/juripredict`) | **Missing from audit scope** | — | `README-INTEGRATION.md`/`README.md` describe a **target FastAPI** API (`/api/v1/*`), while this prompt specifies **NestJS** as the intended backend. This is a **contract/ownership mismatch** that must be resolved before integration. |
| 3 | AI/RAG service | Python, ingestion, embeddings, vector retrieval | **Not found** | **Missing** | — | Frontend expects RAG behavior and corpus discovery (`/answers`, `/corpora`) but no ingestion/indexing code present. |
| 4 | AI Model service | Pretrained LM, tokenizer, inference, evaluation | **Not found** | **Missing** | — | Frontend supports `engine: pretrained` (labeled Standard) vs `rag` (Pro) with no-retrieval semantics. No model/tokenizer/eval artifacts present. |
| 5 | Datasets / legal corpus | Haitian legal corpus and evaluation data | **Not found** (only unrelated `Python-data-ML\datasets`) | **Missing** | — | Corpus described as Constitution, Code pénal, Code civil, Code fiscal (HT), FR/HT language variants; no verified source documents in this repo. Mock data contains `XXX` placeholders. |

**Frontend repository facts (audited):**
- **Git:** branch history available locally (last commits: `1d34274`, `c55b9be`, `a696565`, `cc389e3`, `6d93604`); remote configured (GitHub). Commit dates/history not rewritten here.
- **Entrypoints:** `npm run dev|build|preview|lint|test|test:e2e`.
- **Deploy:** Vercel config present (`vercel.json`, SPA rewrite, security headers incl. CSP report-only).
- **CI:** `.github/workflows/ci.yml` (lint, test, build, Playwright).
- **Docs:** `README.md`, `README-INTEGRATION.md` (source of truth for API shapes), `CLAUDE.md`, `docs/ADMIN.md`, `docs/AUDIT-UX.md`, `docs/REMEDIATION.md`.

---

## 2. Integration readiness report

### 2.1 Frontend readiness (audited module)

| Area | Readiness | Evidence | Gaps / risks |
|---|---|---|---|
| Independent startup | **High** | Vite dev/build, mock mode opt-in (`VITE_USE_MOCKS=true`, never in prod), Playwright runs without backend (`VITE_USE_MOCKS=false` with route interception) | Real end-to-end value requires backend; `/resultat` flow is orphaned by design decision (documented). |
| API client abstraction | **High** | Single HTTP client `src/services/http.js` (base URL, bearer token, timeout/abort, typed `ApiError`, French user messages); services `chat.js`, `api.js`, `corpora.js`, `voice.js` | Admin client has its own wrapper (`admin/core/resources.js`) — acceptable but must stay consistent. |
| Contract awareness | **High** | `src/types/api.js` (JSDoc), `src/lib/citations.js` normalization, README-INTEGRATION §4; tolerant of `sources`/`citations`, field aliases | Backend not present to validate; multipart and optional extensions must be accepted/ignored by server. |
| Safety / truthfulness | **High** | No fabricated answers; demo labeled; mocks fail-closed in prod; safe URL handling for citations/resources | Legal correctness depends on verified corpus and server-side citation validation. |
| Config & env | **High** | `.env.example`, `VITE_*` config in `services/config.js`; secrets not placed in browser vars by convention | `.env` was untracked per remediation notes but git history hygiene must be verified (section 8). |
| Testing | **High** | Vitest (33 files/192 tests per remediation log), Playwright e2e (43/1 skipped), lint/build green per docs; layout regression guarded | E2E largely mocked/intercepted; true integration tests require running services. |
| Deployability | **Medium-High** | Vercel SPA config, headers; CI workflow defined | CSP report-only; needs backend CORS + public API URL; Supabase admin auth not verified against real project. |

### 2.2 Other modules readiness

| Module | Readiness | Blockers |
|---|---|---|
| Backend (NestJS + PostgreSQL + Prisma) | **Unknown (not auditable)** | Repo/code absent; stack differs from documented FastAPI target; DB schema, authZ, OpenAPI, migrations unknown. |
| AI/RAG (Python) | **Unknown** | Ingestion, chunking, embedding model/versioning, pgvector/index, retrieval API, citation grounding unknown. |
| AI Model | **Unknown** | Model weights/tokenizer hosting, inference API, latency, replaceability contract, eval harness unknown. |
| Datasets | **Unknown** | Source provenance, licensing, extraction/OCR quality, versioning, evaluation set unknown. |

### 2.3 Cross-module compatibility risks (high level)
1. **Backend framework mismatch:** prompt requires NestJS orchestrator; existing docs/contracts target FastAPI. Decide canonical backend and keep API contract stable.
2. **No shared schema package:** types live as frontend JSDoc only.
3. **No running integration environment:** no docker-compose, no service URLs, no DB.
4. **Citation/verifiability gap:** frontend can display sources only if backend returns grounded, validated citations.
5. **Auth ambiguity:** Supabase bearer token supported; admin requires `app_metadata.role` + AAL2 (proposed). Backend enforcement not verified.
6. **Streaming undefined:** frontend expects complete JSON today; streaming contract only proposed.

---

## 3. Dependency and compatibility matrix

### 3.1 Frontend dependencies (from `package.json`)

| Category | Dependency | Version | Role | Integration note |
|---|---|---:|---|---|
| Runtime | Node.js | >=22.12.0 (engines) | Tooling/runtime | Align CI, Docker, and contributors. |
| UI | react / react-dom | ^19.3.1 | App framework | Stable modern React; no SSR in Vite SPA. |
| Build | vite | ^8.3.5 | Bundler/dev server | SPA, route-level lazy loading. |
| Styling | tailwindcss, @tailwindcss/vite | ^4.3.3 | Design system | Token-based theming in shell. |
| Routing | react-router-dom | ^7.18.5 | Client routing | Vercel rewrite required (present). |
| State/data | zustand | ^5.0.16 | Client state | Persisted prefs/conversations in localStorage. |
| Data fetching | @tanstack/react-query | ^5.105.0 | Async/server state | Used in app/admin patterns. |
| Forms/validation | react-hook-form, @hookform/resolvers, zod | ^7.91.0, ^7.0.2, ^4.6.7 | Input handling | Useful basis for shared request/response validation. |
| Auth | @supabase/supabase-js | ^2.118.0 | Auth/session token | Bearer token attached when session exists. |
| Charts/icons/misc | recharts, lucide-react, country-flag-icons | ^3.10.1, ^1.63.0, ^1.6.20 | UI | — |
| Test/lint | vitest, @playwright/test, testing-library, oxlint, jsdom | various | Quality | CI-ready. |

### 3.2 Expected cross-module compatibility (target)

| Interface | Producer | Consumer | Format/protocol | Compatibility requirement | Status |
|---|---|---|---|---|---|
| Public Q&A | NestJS orchestrator | Frontend | HTTP JSON `POST /api/v1/answers` | Preserve shared fields (`question,jurisdictions,language,status,answer,citations/sources,limitations`); tolerate extensions | **Specified, unverified** |
| Corpus discovery | NestJS | Frontend | `GET /api/v1/corpora` | `404` => frontend falls back to config; statuses map correctly | **Specified, unverified** |
| Search/article/explain/analyze | NestJS | Frontend | `/search,/articles/{id},/explain,/analyze` | Validate or explicitly keep demo-only | **Specified, unverified** |
| Voice session | NestJS | Frontend | `POST /api/v1/voice/session` + provider adapter | No permanent provider keys in browser; ephemeral tokens/URLs only | **Specified, unimplemented** |
| RAG retrieval | RAG service (Python) | NestJS | Internal HTTP/gRPC/queue (TBD) | Must return grounded passages + metadata + stable IDs for citation validation | **Undefined** |
| Model inference | Model service | NestJS (and/or RAG) | Internal API (TBD) | **Replaceable** behind stable interface; no frontend coupling | **Undefined** |
| Persistence | PostgreSQL (+ pgvector/Prisma) | NestJS | SQL/ORM | Schema/migrations, versioned corpus/chunks/embeddings, auth/RLS strategy | **Undefined** |
| File storage | Object store or local volume | NestJS/RAG | S3-compatible or FS | Private, authorized, retention/deletion, safe parsing | **Undefined** |

### 3.3 Known incompatibilities / decisions needed
- **TypeScript vs JavaScript:** frontend currently JS; prompt asks for shared TS/JSON schemas — satisfy via a `packages/contracts` (TS + emitted JSON Schema) without rewriting the app.
- **FastAPI docs vs NestJS requirement:** publish one canonical OpenAPI and map current frontend expectations.
- **Ports/CORS:** frontend defaults to `http://localhost:8000`; production requires HTTPS API and CORS allowlist (Vercel origin).

---

## 4. Proposed monorepository structure

Target structure to enable 48-hour integration while preserving module boundaries and replaceability:

```text
juripredict/
  README.md
  docs/
    architecture.md
    api/openapi.yaml                 # canonical, versioned
    integration/
      readiness-report.md
      compatibility-matrix.md
      test-plan.md
      deployment.md
      hackathon-checklist.md
  packages/
    contracts/                       # shared source of truth
      src/                           # TypeScript types + zod schemas
      json-schema/                   # generated JSON Schemas
      package.json
    ui-tokens/                       # optional: shared design tokens
  apps/
    web/                             # current frontend (React/Vite/Tailwind)
    api/                             # NestJS orchestrator (REST, auth, orchestration)
  services/
    rag/                             # Python: ingestion, chunking, embeddings, retrieval API
    inference/                       # Python/model server: inference + tokenizer + eval hooks
  data/
    corpus/                          # source manifests (NOT necessarily raw copyrighted files)
      sources.manifest.yaml          # provenance, license, version, checksum
    eval/                            # evaluation questions/expected citations (reviewed)
  infra/
    docker/
      web.Dockerfile
      api.Dockerfile
      rag.Dockerfile
      inference.Dockerfile
    compose/
      docker-compose.dev.yml
      docker-compose.ci.yml
    env/
      .env.example                   # unified template (no secrets)
  scripts/
    smoke/
    import/                          # legitimate import scripts (see section 8)
  .github/workflows/
    ci.yml                           # lint/test/build per app/service + integration smoke
```

**Principles:** frontend talks only to `apps/api`; `apps/api` orchestrates `services/rag` and `services/inference` via stable internal contracts; `packages/contracts` defines DTOs/schemas consumed by web/api/services; model service swappable behind the same inference interface.

---

## 5. API contract documentation (standardized, NestJS-oriented)

Base: `${API_BASE_URL}/api/v1` (frontend default `http://localhost:8000`). Content-Type JSON unless multipart noted. Errors: JSON with `detail` and optional machine `code`; 4xx may expose detail, 5xx must not leak internals (aligned with current frontend).

### 5.1 Core endpoints (frontend consumers)

| Method | Path | Purpose | Auth | Status |
|---|---|---|---|---|
| POST | `/answers` | Answer a legal question (RAG or pretrained), grounded citations | Optional/bearer if session | **Required (Partie 1 contract)** |
| GET | `/corpora` | Discover searchable corpora & availability | Optional | **Recommended** |
| POST | `/analyze` | Case analysis (qualifications/scenarios) | Optional | Used by `/resultat` page |
| POST | `/search` | Search articles/passages | Optional | Used by base juridique |
| GET | `/articles/{id}` | Article detail by stable id | Optional | Used by article page |
| POST | `/explain` | Explain selected legal text | Optional | Used by article page |
| POST | `/voice/session` | Create ephemeral voice session/token | Optional | Voice feature, behind flag |

### 5.2 `POST /api/v1/answers` (canonical)

**Request (JSON or multipart with `files[]`):**
```json
{
  "question": "string (required)",
  "jurisdictions": ["HT"|"FR"|"US"|"CA"],
  "language": "fr"|"ht",
  "conversation_id": "string?",
  "engine": "rag"|"pretrained",
  "search_mode": "global"|"targeted",
  "corpora": ["CONSTITUTIONAL_RAG","PENAL_RAG", "..."],
  "filters": { "document_type": [], "legal_status": [], "date_range": {"from":"ISO8601","to":"ISO8601"} },
  "ephemeral": true,
  "preferences": { "response_language": "string", "style": "string", "audience": "string" }
}
```
Rules: `language` selects FR/HT RAG; `engine=pretrained` => no retrieval, return `citations/sources: []` and explain limitation; drop/ignore unknown corpora safely; never reject unknown optional extensions.

**Response (success/partial):**
```json
{
  "status": "success"|"partial"|"error",
  "request_id": "string",
  "conversation_id": "string",
  "answer": "string",
  "jurisdictions": ["HT"],
  "engine": "rag"|"pretrained",
  "language": "fr"|"ht",
  "search_mode": "global"|"targeted",
  "corpora_used": ["CONSTITUTIONAL_RAG"],
  "sources": [ { /* Citation/Source */ } ],
  "citations": [ { /* legacy alias accepted */ } ],
  "limitations": ["string"],
  "warnings": ["string" | {"type":"contradiction|outdated|...","message":"..."}],
  "processing": { "retrieval_mode": "hybrid|lexical|vector", "retrieved_documents": 0 }
}
```
**Error:** `status:"error"` + `message` and/or HTTP 4xx/5xx with `code` (e.g. `corpus_unavailable`). Frontend must never display an error payload as a legal answer.

### 5.3 Other contracts (summary)
- **`POST /analyze`**: `{query}` -> `{case_summary, possible_qualifications[{name,relevance, sources[{document,article,article_id}]}], scenarios[{title,description}], limitations[], clarification_questions[]}`.
- **`POST /search`**: `{query}` -> `Article[]` with stable `id`.
- **`GET /articles/{id}`**: article fields incl. `content` (official text), metadata, `file_url`.
- **`POST /explain`**: `{text}` -> `{explanation}` kept distinct from official text.
- **`GET /corpora`**: `{corpora:[{id,label?,description?,document_type?,status,document_count?,last_synced_at?}]}`; `GLOBAL_MULTI_CORPUS_RAG` indicates global search availability.

### 5.4 Internal service contracts (to define in `packages/contracts`)

| Contract | Caller -> Callee | Input | Output | Notes |
|---|---|---|---|---|
| `RetrievalRequest` | api -> rag | question, language, jurisdictions, corpora, filters, top_k | ranked passages with `source_id, document_id, corpus_id, offsets/page, excerpt, scores, metadata` | Must be grounding source of truth. |
| `IngestionJob` | admin/api -> rag | source manifest ref, document/version | job id/status, counts, errors | Idempotent, versioned. |
| `InferenceRequest` | api/rag -> inference | prompt/messages or structured context, language, params, stream? | answer text/tokens + usage/metadata | **Stable interface so model is replaceable.** |
| `EvaluationRun` | api/admin -> inference/rag | dataset ref, model/version, config | metrics, failures, artifact refs | No fabricated success states. |

### 5.5 Conventions
- **Versioning:** path prefix `/api/v1`; breaking changes => v2; publish OpenAPI.
- **IDs:** stable, opaque article/source/message IDs.
- **Pagination/filtering:** standardize `page,pageSize,search` for admin/lists.
- **Streaming (future):** SSE events `delta`, `citations`, `done`, `error` with cancellation (not implemented client-side).

---

## 6. Shared data schemas

Canonical home: `packages/contracts` (TypeScript types + Zod + generated JSON Schema). Below are the normalized schemas derived from the audited frontend.

### 6.1 Enumerations
```ts
type JurisdictionCode = 'HT' | 'FR' | 'US' | 'CA';
type AnswerLanguage = 'fr' | 'ht';
type Engine = 'rag' | 'pretrained';
type SearchMode = 'global' | 'targeted';
type AnswerStatus = 'success' | 'partial' | 'error';
type LegalStatus = 'in_force' | 'repealed' | 'amended' | 'historical' | 'to_be_verified' | 'unknown';
type QuoteType = 'direct' | 'paraphrase';
type CorpusStatus = 'available' | 'indexing' | 'maintenance' | 'unavailable' | 'planned';
```

### 6.2 Citation / Source (normalized)
```json
{
  "$id": "Citation",
  "type": "object",
  "required": ["document"],
  "properties": {
    "source_id": {"type":"string"}, "document_id": {"type":"string"},
    "document": {"type":"string"}, "document_title": {"type":"string"},
    "corpus_id": {"type":"string"}, "document_type": {"type":"string"},
    "article": {"type":"string"}, "article_number": {"type":"string"},
    "jurisdiction": {"enum":["HT","FR","US","CA"]},
    "chapter": {"type":"string"}, "section": {"type":"string"},
    "page": {"type":["number","string"]},
    "version": {"type":"string"}, "document_version": {"type":"string"},
    "publication_date": {"type":"string","format":"date"},
    "effective_date": {"type":"string","format":"date"},
    "amendment_date": {"type":"string","format":"date"},
    "indexed_at": {"type":"string","format":"date-time"},
    "legal_status": {"enum":["in_force","repealed","amended","historical","to_be_verified","unknown"]},
    "source_url": {"type":"string","format":"uri"},
    "source_reference": {"type":"string"},
    "excerpt": {"type":"string"}, "content_excerpt": {"type":"string"},
    "quote_type": {"enum":["direct","paraphrase"]},
    "verified": {"type":"boolean"}, "verification_status": {"type":"string"},
    "relevance_score": {"type":"number"}
  }
}
```
*Normalization rules (keep):* accept `sources` or `citations`; alias fields as in `src/lib/citations.js`; only render `http(s)` URLs; never infer `legal_status`.

### 6.3 AnswerRequest / AnswerResponse
- **AnswerRequest:** required `question, jurisdictions[], language`; optional `conversation_id, engine, search_mode, corpora[], filters, ephemeral, preferences`.
- **AnswerResponse:** `status, answer, jurisdictions[], citations|sources[], limitations[], warnings[], corpora_used[], request_id, processing, engine, language`.
- **Multipart:** same fields (objects/arrays JSON-serialized) + repeated `files` (PDF/DOCX/TXT/MD/CSV/PNG/JPG/WEBP, size limits enforced server-side).

### 6.4 Analysis / Search / Article / Explain
- **AnalysisResult:** `case_summary, possible_qualifications[{name,relevance:'high|medium|low',sources[]}], scenarios[{title,description}], limitations[], clarification_questions[]`.
- **Article:** stable `id`, `document_title|document`, `article_number`, `title`, `chapter`, `content`, `file_url`, `relevance`.
- **ExplainResult:** `{explanation}`.

### 6.5 Corpus, Auth, and Storage entities (proposed for monorepo)
- **CorpusDescriptor:** `id,label,description,document_type,status,document_count,last_synced_at`.
- **Document/Version/Chunk (RAG, proposed):** `document_id, corpus_id, jurisdiction, language, source_uri, checksum, legal_status, publication/effective/amendment dates, version_id, chunk_id, offsets/page, text, embedding_model, embedding_version`.
- **Conversation/Message (server, proposed):** user-scoped, optional `ephemeral` (must not persist/train), citations linked to retrieved passage IDs.
- **User/Role (admin):** role from trusted server-side claims (`app_metadata.role`), AAL2 for admin routes.

---

## 7. Docker and environment configuration proposal

No Docker artifacts exist in the audited frontend. Proposed baseline:

### 7.1 Unified environment variables (`infra/env/.env.example`)

```dotenv
# --- shared ---
NODE_ENV=development
LOG_LEVEL=info

# --- web (apps/web, Vite build-time VITE_*) ---
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCKS=false
VITE_AVAILABLE_JURISDICTIONS=HT
VITE_AVAILABLE_ENGINES=rag-fr,rag-ht,pretrained
VITE_AVAILABLE_CORPORA=GLOBAL_MULTI_CORPUS_RAG
VITE_VOICE_ENABLED=false
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_ADMIN_REQUIRE_MFA=true

# --- api (apps/api, NestJS) ---
API_PORT=8000
API_CORS_ORIGINS=http://localhost:5173,https://<vercel-domain>
DATABASE_URL=postgresql://user:pass@postgres:5432/juripredict
RAG_SERVICE_URL=http://rag:8100
INFERENCE_SERVICE_URL=http://inference:8200
AUTH_JWKS_URL=
AUTH_AUDIENCE=
FILE_STORAGE_DRIVER=local|s3
FILE_STORAGE_BUCKET=
FILE_STORAGE_ENDPOINT=

# --- rag (services/rag) ---
RAG_PORT=8100
EMBEDDING_MODEL=
VECTOR_DB_URL=
INGESTION_SOURCE_MANIFEST=/data/corpus/sources.manifest.yaml

# --- inference (services/inference) ---
INFERENCE_PORT=8200
MODEL_ID=
MODEL_PATH=
TOKENIZER_PATH=
MAX_CONCURRENCY=2
```
*Rules:* no secrets in `VITE_*`; server secrets via secret manager/env injection; keep one committed `.env.example` per app/service or a unified template.

### 7.2 Compose sketch (`infra/compose/docker-compose.dev.yml`)
```yaml
services:
  postgres:
    image: pgvector/pgvector:pg16
    environment: { POSTGRES_DB: juripredict, POSTGRES_USER: user, POSTGRES_PASSWORD: pass }
    volumes: [pgdata:/var/lib/postgresql/data]
    ports: ["5432:5432"]

  api:
    build: { context: ../.., dockerfile: infra/docker/api.Dockerfile }
    env_file: [../env/.env.api]
    depends_on: [postgres, rag, inference]
    ports: ["8000:8000"]

  rag:
    build: { context: ../.., dockerfile: infra/docker/rag.Dockerfile }
    env_file: [../env/.env.rag]
    depends_on: [postgres]
    ports: ["8100:8100"]
    volumes: ["../../data:/data:ro"]

  inference:
    build: { context: ../.., dockerfile: infra/docker/inference.Dockerfile }
    env_file: [../env/.env.inference]
    ports: ["8200:8200"]

  web:
    build: { context: ../.., dockerfile: infra/docker/web.Dockerfile }
    environment:
      VITE_API_BASE_URL: http://localhost:8000
    ports: ["5173:80"]
    depends_on: [api]

volumes: { pgdata: {} }
```

### 7.3 Dockerfile notes
- **web:** Node 24 build (`npm ci && npm run build`) -> static serve (nginx) with SPA fallback; inject runtime config only via build-time `VITE_*` or a runtime config endpoint/file.
- **api:** Node 24, `npm ci --omit=dev`, run migrations on start (controlled), healthcheck `/api/v1/health`.
- **rag/inference:** Python slim, pinned deps (`uv/pip-tools/poetry lock`), non-root user, preload/index steps explicit and reproducible.
- **Healthchecks & deps:** all services expose `/health`; compose `depends_on` with health conditions where supported.

---

## 8. Git and hackathon compliance

**Cannot inspect official competition rules from this environment.** The plan below is compliant-by-default and must be validated against the event’s published rules before any import.

### 8.1 Mandatory pre-import checks (event day 0)
1. **Obtain and archive** the official rules (allowed pre-existing code, licenses, attribution, dataset/model restrictions, team ownership, submission history requirements).
2. **Record decision:** permitted / permitted with disclosure / not permitted, per module and per asset (code, weights, corpus).
3. **Do not create the official hackathon repository before its authorized creation date/time.**

### 8.2 Module eligibility classification (provisional, to confirm)

| Asset | Origin (known/assumed) | Likely classification | Required action |
|---|---|---|---|
| This frontend repo | Pre-existing team work (git history present) | **Pre-existing code — disclose if allowed** | Preserve history/authors; include LICENSE/NOTICE as required; document scope. |
| Backend/RAG/Model/Datasets repos | Not found/audited | **Unknown** | Locate, verify authorship/license/provenance; classify each. |
| Third-party deps (npm/pypi) | Open source | **Dependencies — usually allowed** | Keep lockfiles/licenses; no vendoring without attribution. |
| Pretrained model weights/tokenizer | Unknown | **High scrutiny** | Verify license, redistribution, and competition policy; prefer downloadable-by-script or clearly permitted artifacts. |
| Haitian legal texts | Public/legal sources (to verify) | **Data provenance required** | Document official source, version/date, extraction method, rights; do not claim verification without evidence. |

### 8.3 Legitimate integration plan for the 48-hour event
- **T-0 (authorized moment):** create official monorepo/repo per rules.
- **Import method (choose rule-compliant one):**
  - *Preferred if allowed:* `git subtree`/submodule or documented import preserving commits and authors (`--allow-unrelated-histories` only with full history retained), plus an `IMPORT_PROVENANCE.md` noting source repo/commit/date.
  - *If history import disallowed but code reuse allowed:* copy snapshots and document origin, authors, and what was pre-existing vs created during hackathon.
- **Never falsify commit dates or authors.** Do not rebase to fabricate timeline; keep original SHAs in provenance notes.
- **Hackathon work log:** all integration, glue code, fixes, tests, and demo prep done during event must be committed during event with clear messages.
- **Attribution:** include team members (e.g. Desulma Jhonsley, Ralph Meus, Gassendy John Rene as stated in README) and any external sources/tools as required.

---

## 9. Integration test plan

### 9.1 Smoke tests (required)

| ID | Target | Preconditions | Steps | Expected result |
|---|---|---|---|---|
| S1 | Frontend startup | Node 22+/deps installed | `npm ci && npm run dev` or serve build | App loads, no fatal console errors; home renders |
| S2 | Backend startup | DB/env ready | start NestJS app | `/api/v1/health` 200, OpenAPI served |
| S3 | Database connectivity | Postgres(+pgvector) running | run migrations + health/query | connection OK, migrations applied |
| S4 | RAG retrieval | corpus indexed | call retrieval endpoint with known query | returns ranked passages with metadata/ids (or explicit empty+reason) |
| S5 | Model inference | model service up | call inference endpoint | returns text/stream within timeout; handles preload/errors |
| S6 | API communication | web+api running | web -> `POST /answers` (and `/corpora`) | valid response rendered, errors shown explicitly |
| S7 | Complete legal question workflow | all services + minimal corpus | ask FR/HT question in UI | answer displayed with grounded citations/limitations or honest abstention; no fabricated sources |

### 9.2 Contract & integration tests
- **Schema tests:** validate requests/responses against JSON Schemas (Zod/Pydantic/class-validator) for `/answers`, `/corpora`, `/search`, `/analyze`.
- **Negative cases:** missing sources -> abstain/limitations; 401/403/404/413/422/429/5xx; `corpus_unavailable`; invalid URLs rejected; pretrained => empty citations.
- **Frontend contract tests:** run Vitest/Playwright against a mocked or fixture API matching OpenAPI.
- **RAG grounding tests:** every returned citation maps to a retrieved chunk/article id and version.
- **Replaceability test:** swap inference implementation (mock/model A/model B) without frontend changes and without API contract change.

### 9.3 Suggested CI stages
1. **Unit/lint/build (per package):** web, api, rag, inference.
2. **Contract check:** OpenAPI/JSON Schema compatibility.
3. **Compose smoke:** spin up postgres+api(+mocks) and run S1-S3,S6 with fixtures.
4. **Full integration (nightly/pre-demo):** S4,S5,S7 on verified corpus slice.

---

## 10. Deployment plan

| Environment | Purpose | Components | Notes |
|---|---|---|---|
| Local dev | fastest iteration | Vite dev server + api + postgres/pgvector (+ rag/inference or mocks) | `VITE_USE_MOCKS=false` when api available; CORS allow localhost. |
| CI / preview | automated validation | containerized compose or mocked API | no real secrets; deterministic fixtures. |
| Hackathon demo | reliable live demo | hosted web + hosted api + managed DB + rag/inference (or lightweight model) | pre-warm model/index; healthchecks; fallback script if service degrades. |
| Production-like (post-event) | hardening | Vercel/static web or container, NestJS behind TLS, managed Postgres/pgvector, object storage | CSP enforced, auth/RLS, rate limits, observability, retention policy. |

**Key deployment steps:**
1. Deploy PostgreSQL/pgvector and run migrations; load verified corpus/index (versioned).
2. Deploy `services/inference` then `services/rag` with healthchecks and resource limits.
3. Deploy `apps/api` (NestJS) with CORS, auth verification, timeouts/rate limits, and internal URLs to rag/inference.
4. Deploy `apps/web` with `VITE_API_BASE_URL` pointing to public HTTPS API; `VITE_USE_MOCKS=false`.
5. Verify S1-S7 and admin access controls (401/403) before demo.
6. **Rollback:** keep previous image tags and DB migration rollback/backup plan; feature-flag new corpora/engines.

---

## 11. Hackathon execution checklist (48 hours, rule-compliant)

### Pre-authorization / prep (do now, no official repo creation)
- [ ] Confirm official rules on pre-existing code, models, datasets, and repo creation time; document decisions.
- [ ] Locate and gain access to backend, RAG, model, and dataset repositories/owners.
- [ ] Decide canonical backend (NestJS per goal) and publish/agree OpenAPI mapping from current frontend contracts.
- [ ] Prepare `packages/contracts` (TS + JSON Schema) and unified `.env.example`.
- [ ] Identify minimal verified Haitian corpus slice and evaluation questions for demo.
- [ ] Verify licenses/provenance for corpus texts and model weights; prepare disclosure notes.

### Hour 0–4 (after official repo is allowed)
- [ ] Create official repo/monorepo per rules; add `IMPORT_PROVENANCE.md`.
- [ ] Import modules legitimately (preserve history/authorship where allowed); tag pre-existing baseline.
- [ ] Stand up `docker-compose.dev` skeleton and health endpoints.

### Hour 4–16
- [ ] Implement NestJS orchestration for `POST /answers`, `/corpora` (and agreed endpoints) matching contracts.
- [ ] Wire RAG retrieval + citation validation; wire pretrained inference behind replaceable interface.
- [ ] Connect DB (Prisma/Postgres/pgvector) and minimal ingestion/index for demo corpus.
- [ ] Point frontend to API; disable mocks; fix contract mismatches.

### Hour 16–32
- [ ] Run smoke tests S1–S7; fix blocking issues.
- [ ] Add/verify abstention, limitations, and source grounding behavior.
- [ ] Stabilize auth/CORS/env and demo data.

### Hour 32–44
- [ ] Polish demo flow (FR/HT question, citations, limitations, admin read-only if available).
- [ ] Freeze dependencies; run full lint/test/build/integration suite.
- [ ] Prepare deployment and rollback.

### Hour 44–48
- [ ] Final demo rehearsal and evidence capture (screens, health, sample grounded answers).
- [ ] Ensure README/docs state what is real, mocked, or experimental and list pre-existing components per rules.
- [ ] Submit with accurate history and attribution.

---

## 12. Components: real, mocked, or experimental (audited frontend)

| Component | Status | Notes |
|---|---|---|
| Public pages (home, resources, about, legal disclaimer) | **Real (UI)** | Static/catalog content in-app; legal validation of content may still be required. |
| Assistant UI, conversation management, local history, search, export, settings | **Real (client-side)** | Persisted in browser `localStorage`; not server-synced. |
| `/api/v1/answers` integration client | **Real client, backend-dependent** | Works against real API; mock path opt-in and labeled. |
| Mock answer/analyze/search/article/explain | **Mock/demo (guarded)** | Enabled only with `VITE_USE_MOCKS=true` and never in production builds. |
| Corpus selector & discovery handling | **Real UI + contract handling** | Depends on `/corpora` or `VITE_AVAILABLE_CORPORA`. |
| Dictation (Web Speech API) | **Real but browser/external-engine dependent** | No JuriPredict backend audio processing. |
| Voice conversation panel/session flow | **Experimental / not connected** | Requires backend session endpoint and provider adapter. |
| Analyze/result flow (`/resultat`) | **Real route, functionally limited** | Orphaned/no entry point per remediation; needs product/backend hookup. |
| Admin Control Center UI | **Real UI, demo-backed by default** | Reads from mocks in mock mode; **writes blocked** as `BackendNotConnectedError`; real ops require `/api/v1/admin/*`. |
| Auth (Supabase) / MFA-gated admin | **Implemented client-side, unverified e2e** | Needs real Supabase project and server enforcement. |
| Streaming responses | **Not implemented** | Contract proposed only. |
| Server-side storage, ingestion, RAG, inference, verified corpus | **Not present in this repo** | External modules; unknown/experimental until integrated and tested. |

---

## Integration requirements mapping (prepared)

| Requirement | Prepared artifact/decision | Status |
|---|---|---|
| Unified environment configuration | Section 7.1 + `.env.example` alignment | **Prepared** |
| Backend API conventions | Section 5 (REST, errors, versioning, auth) | **Prepared, needs NestJS implementation** |
| Frontend service contracts | `services/http.js`, `chat.js`, `api.js`, `types/api.js`, README-INTEGRATION | **Ready in frontend** |
| RAG retrieval interface | `RetrievalRequest/Response` internal contract | **Proposed** |
| Model inference interface | `InferenceRequest/Response` stable, swappable | **Proposed** |
| Streaming protocol | SSE event contract (`delta/citations/done/error`) | **Proposed (not implemented)** |
| Database connection strategy | PostgreSQL + pgvector, Prisma in `apps/api`, migrations/health | **Proposed** |
| File storage strategy | Private object storage or local volume, server-side validation/retention | **Proposed** |
| Authentication integration | Supabase bearer token now; server-verified JWT/roles/AAL2 for admin | **Prepared/proposed** |
| Error handling conventions | `ApiError` kinds, user-safe FR messages, 4xx detail only, no error-as-answer | **Ready in frontend; enforce server-side** |

**Key architectural constraints respected:** frontend does not depend on internal AI model implementation; NestJS (target) orchestrates frontend↔RAG↔inference; model must be replaceable behind a stable inference contract.

---

## Dependencies that could block integration

1. **Missing modules/repos** (backend, RAG, inference, datasets) — highest risk.
2. **Backend stack/contract mismatch** (NestJS required vs FastAPI-documented endpoints).
3. **Hackathon rule uncertainty** on pre-existing code/models/corpus.
4. **Corpus provenance and verification** (licensing, OCR/extraction quality, stable article IDs, citation grounding).
5. **Model availability/licensing and compute** (weights access, hosting, latency, tokenizer compatibility).
6. **Auth/admin backend** (Supabase project config, JWT validation, `app_metadata.role`, AAL2).
7. **Environment/secrets and CORS** for deployed demo (Vercel + API origin).
8. **Streaming and file-processing scope** if required for demo but currently unimplemented.
9. **Git hygiene**: verify `.env` not leaked in history; rotate any exposed secrets if found.

*End of audit.*
