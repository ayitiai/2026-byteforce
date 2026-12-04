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

Conversation persistence is not implemented.

## Haitian Creole voice (Lambbi)

The voice provider is Lambbi (`https://www.lambbi.xyz`). Its key (`LAMBBI_API_KEY`) is **backend-only**: never a `VITE_*` variable, never logged. Without a key, both features are disabled.

**`POST /api/v1/voice/speak`** — reads an answer aloud (Creole: Lambbi; French: OpenAI speech, see below).
- Body: `{text (≤ 6000 chars), language: "ht" | "fr"}`. Authenticated, 30 requests/min.
- Returns `audio/wav`, with `Cache-Control: no-store`.
- Before synthesis, citation markers and Markdown are removed, and the text is split at sentence ends into pieces of at most 1,200 characters; the resulting WAV segments are joined into one file.
- The same text is synthesized once and then served from an in-memory cache, which saves quota and paid minutes.
- Errors:
  - out of credit: 503 `voice_credit_exhausted`;
  - provider rate limit: 429 `voice_rate_limited`;
  - provider unreachable: 503 `voice_unavailable`, after one retry on 502/504.

**`POST /api/v1/voice/transcribe?language=ht`** — dictation in Creole.
- Uses Lambbi ASR with `lang=ht&punctuate=1`, limited to about 4.5 MB of audio. The `correct` and `translate` options are never requested (third-party processing).
- If Lambbi fails, local Whisper takes over when it is available. French dictation stays on local Whisper.

**Provider limits:** Lambbi allows 90 TTS and 30 ASR requests per 10 minutes per address. All our calls come from the backend, so these limits are shared by all users.

**Settings:** `LAMBBI_BASE_URL` (https only), `LAMBBI_TTS_MODEL` (default `v3`), `LAMBBI_TTS_VOICE` (default `female1`), `LAMBBI_ASR_ENABLED` (default `true`), `LAMBBI_REQUEST_TIMEOUT_MS` (default `60000`).

## Voice conversation (pipeline)

**`POST /api/v1/voice/session`** — authenticated, 10 requests/min. Body: `{language: "fr" | "ht", conversation_id?, jurisdictions?, engine?, preferences?}`. Returns `{provider: "juripredict-pipeline", language, stt, tts, max_turn_seconds: 60}`:
- `stt`: `lambbi` (Creole), `openai` (French), or `whisper` (local fallback);
- `tts`: `lambbi`, `openai`, or `browser` when no server voice is configured.
- Returns 503 `speech_unavailable` when no transcription is available for that language.

No provider writes the answer. Each turn is: `POST /voice/transcribe?language=…&channel=conversation` → the regular `POST /answers` (corpus search, citation checks, warnings) → `POST /voice/speak`. The frontend falls back to the browser voice if the server voice fails.

**French voice (OpenAI).**
- `OPENAI_API_KEY` is backend-only and never logged.
- Transcription uses `/v1/audio/transcriptions` (`gpt-4o-mini-transcribe`, `language=fr`). It applies **only** with `channel=conversation`; French dictation stays on local Whisper.
- Speech uses `/v1/audio/speech` (`gpt-4o-mini-tts`, voice `coral`, WAV, at most 4,000 characters, cut at a sentence end). The same text is cached in memory.
- Only the recorded question and the validated answer text are sent; no identity.
- Errors:
  - no credit (`insufficient_quota` / `credit_balance_exhausted`): 503 `voice_credit_exhausted`;
  - rate limit: 429 `voice_rate_limited`;
  - otherwise: 503 `voice_unavailable`.
- When OpenAI transcription fails, local Whisper takes over (demo mode).
- Settings: `OPENAI_VOICE_ENABLED` (default `true`), `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`, `OPENAI_STT_MODEL`, `OPENAI_VOICE_TIMEOUT_MS` (default `60000`).

## Document analysis

**Request.** `POST /api/v1/documents/analyze`, `multipart/form-data`:
- `file`: exactly 1 file, PDF, DOCX, TXT or MD, at most 10 MB;
- `question`: optional, at most 2,000 characters;
- `language`: optional, `fr` or `ht`.

The route requires authentication and allows 6 requests per minute.

**Processing.**
- **Order of checks:** the guard runs before the upload is parsed, so an anonymous request never has its file read.
- **Privacy:** the file is forwarded **in memory** to the private engine (`POST /internal/v1/documents/analyze`, base64 in JSON) and is never stored or logged. The user's file name is not forwarded.
- **Extraction:**
  - PDF text layer, up to 50 pages;
  - scanned PDF: OCR of the **first 3 pages** only;
  - DOCX: `word/document.xml`, with a size guard;
  - TXT/MD: UTF-8 or cp1252.
- **Analysis:** the corpus is searched with the question plus the start of the document. The document (first 3,500 characters) is given to the model as context, **never as a source**.

**Response.** The response is validated like `/answers`:
- citations are limited to corpus passages and filtered;
- legal-status warnings are applied;
- the model abstains when the evidence is insufficient;
- limitations state that only part of the document was read, or that OCR was used.

**Errors.**
- 400: `missing_document`, or a document code with a French message (`too_many_pages`, `no_text_found`, `unreadable_document`…);
- 413: file too large;
- 415: unsupported format.

**Known limit.** The analysis quality depends on the small local model. In a real test (a theft complaint), the pipeline and its safeguards worked, but the model's legal reasoning was wrong.

## Progressive answers (streaming)

`POST /api/v1/answers/stream` takes the same body, authentication (401), validation (400) and limits as `/answers`, with 10 requests per minute.

**Availability.** It returns **404 while `AI_STREAMING_ENABLED` is not `true`**; clients then use `/answers`.

**Response.** Server-Sent Events (`text/event-stream`), with no-cache and anti-buffering headers. Each event is one JSON `data:` line:

| Event | Data | Meaning |
|---|---|---|
| `start` | `{request_id}` | Request accepted |
| `stage` | `{stage}` | `translating_question`, `retrieving`, `retrieved`, `generating`, `generated`, `validating_citations`, `translating_answer` |
| `token` | `{text}` | **Provisional** answer text; never validated, carries no citations |
| `complete` | same body as `/answers` | Final result, produced by the same validation as `/answers` (citation filter, legal warnings, abstention, citation verification) |
| `error` | `{code, message}` | Safe code and French message; no partial answer is ever presented as complete |

**Keep-alive.** SSE comments (`: keep-alive`) are sent while the model reads the prompt.

**Interruptions:**
- a client disconnect cancels the engine request, and therefore the generation;
- a stream that ends without `complete` yields `error`, with code `stream_incomplete` or `stream_timeout`.

The private engine route is `POST /internal/v1/answers/stream`, protected by the service token.

## Admin (Control Center) routes

All `/api/v1/admin/*` routes require a Supabase bearer token, a role in `app_metadata.role`, and the listed permission in `app_metadata.permissions` (explicit list; the role alone does not grant permissions). Every call is written to `admin_audit_log`.

**Implemented:**
- `users`, `users/{id}`, `audit-logs`: admin, AAL2.
- `corpora`, `legal-sources`, `metrics/overview`, `metrics/analytics`, `activity`.

**RAG and LLM administration.** These routes are delegated to the private AI Engine (`/internal/v1/admin/rag/*`, service token, fixed path allow-list). They exist in demo mode only. When the engine is unavailable they return 503, and no result is ever simulated.

| Route | Roles | Permission | Notes |
|---|---|---|---|
| `GET models`, `GET models/{id}` | admin, ai_engineer, data_manager | `models:read` | LLMs installed in the local Ollama (active one marked), embedding and speech models |
| `GET settings/ai` | admin, ai_engineer | `settings:read` | `llmModel`, `temperature`, `topK`, `firstPassageChars`, `passageChars`; `abstainWithoutSources` is always `true` |
| `PATCH settings/ai` | admin, **AAL2** | `settings:write` | Validated (installed LLM only, bounded values, unknown fields rejected). Applied live; reset on engine restart. Audited with the changed field names. |
| `POST retrieval/test` | admin, ai_engineer, data_manager | `rag:run` | `{query, corpus?, topK?}` → passages, as the answer engine would retrieve them (no generation). 30/min. |
| `GET evaluations` | admin, ai_engineer, data_manager | `models:read` | Benchmark history (in memory, last 20) with progress and real metrics. Missing metrics are `null`. |
| `POST evaluations` | admin, ai_engineer, **AAL2** | `evaluation:run` | `{name, kind: "retrieval" \| "answers"}` → 202 with the running job. 409 if a run is in progress; 5/min. |

**Benchmarks** run on the team-labelled questions (`ai-engine/app/demo/evaluation.py`). They are indicators for comparing LLMs and settings, not a legal quality measure.
- `retrieval` (no LLM, seconds): source recall and MRR.
- `answers` (active LLM, about 1–2 min per question on CPU): expected article cited, citation precision, correct abstention, average latency.

The remaining Control Center routes (training, deployments, datasets, documents, ingestion runs, reviews, sessions, other settings sections) are **not implemented**. The interface shows the server's 404 message for them.

`/auth`, `/users` and `/legal-cases` are protected with Supabase Auth bearer tokens. `POST /legal-cases/{id}/analyses` checks dossier ownership and returns 503 without persistence until a real processor is configured. `GET /db-check` has been removed. `/` is a liveness response only; no public database diagnostic is exposed.
