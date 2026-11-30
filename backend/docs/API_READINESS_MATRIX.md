# API readiness matrix

Audit performed 2026-11-23 against `frontend/src/services`, `frontend/src/pages`, `frontend/src/admin` and Backend controllers. Status distinguishes a route existing from the user-visible feature being operational.

AI adapter follow-up: 2026-11-24. The HTTP transport adapter is now implemented and tested with mocked upstream responses; no AI Engine repository/service was found, so no live AI path is available.

| Feature | Endpoint(s) actually called | Frontend | Backend | AI Engine / external | Tests in this workspace |
|---|---|---|---|---|---|
| Corpus discovery | `GET /api/v1/corpora` | Connected through `fetchCorpora`; displays available/empty states | Implemented from validated, effective Haitian source rows with indexed chunks; exposes Constitution, Penal and global | None | Backend service test; frontend corpus tests; builds |
| Legal search | `POST /api/v1/search` | Connected; sends query, selected Haitian jurisdiction and supported corpus filter | PostgreSQL lexical full-text search, only verified/current sources, max 20; filters jurisdiction and corpus; no vector search | No AI required for current lexical search | Repository/service/E2E coverage; current focused tests |
| Article lookup | `GET /api/v1/articles/:id` | Connected from result links | Returns only verified/current rows and source metadata; invalid UUID 400, ineligible/missing 404 | None | PostgreSQL and mocked HTTP coverage from Phase 3 |
| Structured analysis | `POST /api/v1/analyze` | Service exists; home flow intentionally uses mock in configured demo; bearer token sent when present | Requires verified Supabase bearer token; injectable AI port; configurable HTTP adapter now exists; no persistence from this route | No AI Engine repository or service found; adapter remains off until URL/token are configured | Adapter unit tests with mocks; no live AI test |
| Explanation | `POST /api/v1/explain` | Service exists; bearer token sent when present | Requires verified Supabase bearer token; configurable HTTP adapter exists; no persistence | No AI Engine repository or service found; adapter remains off until URL/token are configured | Adapter unit tests with mocks; no live AI test |
| Assistant answer | `POST /api/v1/answers` | Connected; request supports JSON; attachments currently sent as multipart; bearer token sent when present | Requires verified Supabase bearer token; configurable HTTP adapter exists; validates envelope and re-resolves citations to verified/current chunks; multipart parsing/storage not implemented | No AI Engine repository or service found; adapter remains off until URL/token are configured | Adapter unit tests with mocks; no live AI test |
| Auth | Supabase Auth SDK in Frontend; Backend bearer auth on `/users` and `/legal-cases` | Frontend uses Supabase directly for login/session; admin UI reads `app_metadata` role | Backend validates access token through Supabase; user/case routes guarded | Supabase credentials and live token verification not exercised here | Unit and prior local integration coverage; no live Supabase validation |
| Legal cases | Backend `/legal-cases/*` | No matching calls found in Frontend services | Owner-scoped CRUD/intake and analysis request; analysis returns 503 without processor | AI required for intake/analysis | Backend ownership E2E from Phase 3 |
| Admin resources | `/api/v1/admin/{resource}` (dynamic client) | Pages/clients exist for users, corpora, datasets, AI, monitoring, security and settings | No matching `/api/v1/admin/*` module. Some independent `/users` routes exist behind guards, with a different contract | Several operations would need ingestion/model/monitoring services | Frontend mock/UI tests only; no real admin API tests |
| Voice session | `POST /api/v1/voice/session` | Service/hook exists; disabled by configuration | No route | Voice provider not present | Frontend mock tests only; no provider test |
| Conversation history | No Backend history route called by current chat; Frontend stores conversation state locally | Local store and browser persistence | No persistent conversation/message API | AI required for assistant replies | Frontend tests; no Backend persistence tests |
| Attachments | Multipart `POST /api/v1/answers` | Composer accepts configured extensions and sends files | JSON only; multipart currently 400; no private storage, scanning or extraction | AI document ingestion absent | Browser test previously confirmed 400; no upload security tests |

## Changes made during this audit

- Corpus discovery now counts distinct verified sources and indexed chunks separately, returns Haitian jurisdiction and uses `empty` until indexed content exists. `available` requires indexed chunks.
- Search accepts optional `jurisdiction` and `corpora` filters. The Frontend passes its Haiti/corpus selection for the two supported corpus filters. Default search remains Haiti-wide.
- Search and article responses include source type, jurisdiction, version, publication/effective dates and verification metadata.
- Structured analysis, explanation and answer routes require a Supabase bearer token. The injectable AI Engine port now selects a configured HTTP adapter only when both its private base URL and service token are present. Otherwise the no-engine implementation remains the default and returns 503 after authentication.

## Readiness

**Partially ready.** Search/article access and corpus discovery are real Backend capabilities. AI-backed interactions correctly fail closed. Admin API, persistent chat, voice and secure file storage remain unimplemented. There is no AI Engine code in the workspace; no live external AI behavior is claimed.
