# Frontend/backend compatibility

Contracts were checked against `frontend/src/services/api.js`, `frontend/src/services/chat.js`, and `frontend/src/services/http.js`. Browser integration used a local Vite origin with real Backend calls and CORS.

| Endpoint | Result | Current behavior |
|---|---|---|
| `POST /api/v1/analyze` | Error contract compatible | Valid request returns structured 503 `ai_engine_unavailable` unless the optional HTTP adapter is configured; no analysis is invented. |
| `POST /api/v1/search` | Compatible | PostgreSQL full-text search returns the Frontend article shape; only verified, in-force, date-applicable sources appear. Empty search returns `[]`. |
| `GET /api/v1/articles/{id}` | Compatible | Valid verified article returns 200; missing/ineligible article returns 404; malformed UUID returns 400. |
| `POST /api/v1/explain` | Error contract compatible | Valid request returns structured 503 `ai_engine_unavailable` unless the optional HTTP adapter is configured; no explanation is invented. |
| `POST /api/v1/answers` | JSON error contract compatible | Accepts question, jurisdictions, language and optional conversation/options. Returns structured 503 unless the optional HTTP adapter is configured. |
| `GET /api/v1/corpora` | Implemented | Returns availability, jurisdiction, distinct source/document counts and indexed chunk counts for verified/current Haitian sources; corpus status is `available` only when eligible chunks exist, otherwise `empty`. The timestamp reflects source-row updates, not a background indexing job. |

The Frontend serializes requests with attachments as multipart `FormData`. The Backend does not yet parse or process uploads; the observed multipart response is 400. Keep that path disabled or handle the error until upload validation, size limits and storage/security behavior are implemented.

Public `/answers` belongs to the Backend and is distinct from the future AI service's internal `/answers`. No prose response is converted to legal qualifications. Browser coverage confirmed CORS, search results/empty results, article success/ineligibility, AI 503 responses, and the chat's visible 503 handling on desktop and mobile.

The Frontend Control Center contains admin resource clients (`/api/v1/admin/*`), but the Backend has no matching admin resource module yet. Those pages therefore are not functional against the real API. Backend `/users` has AuthGuard and admin role checks but is not the Frontend's `/api/v1/admin/users` contract. Frontend role/MFA checks are not server authorization. Do not wire admin writes until backend permissions, persistence, audit logging and upload scanning exist.

Voice sessions (`/api/v1/voice/session`) and conversation persistence are not implemented. Chat and structured legal analysis remain unavailable until a real AI Engine is deployed and configured. Chat attachments currently produce a 400 because multipart upload is unsupported.
