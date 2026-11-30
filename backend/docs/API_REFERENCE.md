# API reference

Base URL: `http://localhost:3000` by default. The Frontend uses `VITE_API_BASE_URL` (legacy `VITE_API_URL` is also read). All public paths below include `/api/v1`.

## Public endpoints

Search accepts optional `jurisdiction` (currently only `HT`) and `corpora` (`CONSTITUTIONAL_RAG`, `PENAL_RAG`, or `GLOBAL_MULTI_CORPUS_RAG`). With no corpus filter it searches all eligible Haitian sources. Retrieval is lexical PostgreSQL full-text only, not vector search. Search/article payloads include source type, jurisdiction, version, publication/effective dates and verification metadata.

`GET /api/v1/corpora` returns availability and counts for currently effective Haitian constitutional and criminal-code sources that pass the legacy searchable filter (not a legal verification; see D-03 below). A corpus is `available` only when it has eligible indexed chunks; otherwise it is `empty`. Each descriptor includes jurisdiction, distinct source/document counts, indexed chunk count and latest source-row update time. The timestamp is not an AI indexing job status; indexing jobs are not implemented.

- `POST /api/v1/analyze` — JSON `{ "query": "..." }`. Valid requests return 503 `ai_engine_unavailable` until a real structured-analysis engine exists.
- `POST /api/v1/search` — JSON `{ "query": "..." }`. Returns an array of `{id, document_title, document, article_number, title, chapter, content, file_url, verified, verification_status}` from currently applicable sources that pass the legacy searchable filter; maximum 20. Empty result is `[]`.
- `GET /api/v1/articles/{id}` — chunk UUID. Returns a matching searchable, currently applicable article; 404 for missing or ineligible sources; 400 for malformed UUID.

**Verification fields (contract change D-03, 2026-11-30).** In search results, article responses and answer citations, `verified` is always `false` and `verification_status` is always `"unverified"`. The previous values (`verified: true`, `verification_status: "validated"` or `"verified"`) were derived from the mutable legacy flag `legal_source.verificationStatus`, which is not a traceable legal review (dossier AI.3F 81 §5.3). The legacy flag still restricts which rows are searchable, but it is no longer reported as verification. These fields will report real verification only once persisted v1 review decisions exist (AI.3F). Clients must not display these passages as verified.
- `POST /api/v1/explain` — JSON `{ "text": "..." }`. Valid requests return 503 `ai_engine_unavailable` until a real explanation engine exists.
- `POST /api/v1/answers` — JSON `{ "question": "...", "jurisdictions": ["HT"], "language": "fr" }`; optional `conversation_id`, `engine`, `search_mode`, `corpora`, `filters`, `ephemeral`, and `preferences`. Returns 503 `ai_engine_unavailable` until a real AI client exists.

The Frontend sends `/answers` as multipart when files are attached. Multipart parsing and file processing are not implemented; the current response is 400.

Validation errors return 400; throttling may return 429; unexpected errors use a generic 500 body. AI-unavailable responses include `statusCode`, `message`, `code`, `timestamp` and `path`.

## Authenticated routes

`POST /api/v1/analyze`, `/api/v1/explain`, and `/api/v1/answers` require `Authorization: Bearer <Supabase access token>`. A missing/invalid token returns 401 before request processing. AI-backed requests return 503 for an authenticated caller while the AI Engine is unconfigured or unavailable. The optional private HTTP adapter requires both `AI_ENGINE_BASE_URL` and `AI_ENGINE_SERVICE_TOKEN`; it does not provide the AI model or retrieval system. Public search, article lookup and corpus discovery remain unauthenticated.

Frontend Control Center `/api/v1/admin/*`, voice sessions and conversation persistence are not implemented.

`/auth`, `/users` and `/legal-cases` are protected with Supabase Auth bearer tokens. `POST /legal-cases/{id}/analyses` checks dossier ownership and returns 503 without persistence until a real processor is configured. `GET /db-check` has been removed. `/` is a liveness response only; no public database diagnostic is exposed.
