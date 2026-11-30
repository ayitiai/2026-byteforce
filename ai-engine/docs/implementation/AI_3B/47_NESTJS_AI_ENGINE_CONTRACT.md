# AI.3B — NestJS / AI Engine retrieval contract

## Contract boundary

The existing public API remains owned by NestJS and is unchanged. This phase defines a versioned internal passage-retrieval contract only; it does not wire a new controller or enable public retrieval. NestJS owns authentication/authorization, source-of-truth metadata, eligibility decisions, citation validation, and user-facing response policy. FastAPI performs query embedding, dense/lexical retrieval and ranking only; it cannot approve a source or determine legal effect.

## Internal v1 payload

Request: implemented `POST /internal/v1/retrieve`, authenticated with the configured internal Bearer service token. JSON requires `contract_version: "legal-retrieval/v1"`, `query` (1–500 characters, non-whitespace alphanumeric content), `language` (`ht`, `fr`, `en`); `jurisdictions` defaults to exactly `["HT"]`; optional `document_types` is a list of the controlled legal document types, `as_of` defaults to current date, and `top_k` defaults to 10 and is bounded 1–50. Unknown fields are rejected. The current endpoint returns 401 for invalid credentials, 422 for invalid request, 503 when retrieval is not ready, and 504 for timeout.

Response: same `contract_version`, `dense`, `lexical`, and `hybrid` ranked passage arrays, and `timings`. Each passage carries chunk/document IDs, title/type, article reference, page, language, content, source hash/version/legal status, vector/lexical/final ranks and scores, embedding model and revision. FastAPI response models are strict; the NestJS mirror rejects missing or extra fields and unsupported contract versions.

## Fail-closed operation

Until storage, metadata gates, and source/citation validation are implemented and connected, the retrieval service remains not-ready (503). An empty/unavailable schema is not treated as proof of an eligible corpus. NestJS must independently match every returned chunk to an eligible source version and valid citation before any downstream use. No answer generation may invent citations or turn retrieval scores into legal approval.

Implementation references: `ai-engine/app/api/routes/internal.py`, `ai-engine/app/retrieval/models.py`, `ai-engine/app/retrieval/service.py`, and `backend/src/modules/legal-source/contracts/legal-document-metadata-v1.ts`. FastAPI route and Bearer authentication exist. NestJS caller integration, persisted metadata lookup, and end-to-end source/citation revalidation remain outstanding.
