# AI Engine integration contract

## Deployment boundary

React calls only the NestJS Backend. The future Python service must remain on a private network and must never be called directly by the browser. No AI Engine repository or service is present in this workspace. The Backend currently binds `AI_ENGINE_CLIENT` to `UnavailableAIEngineClient`, which returns HTTP 503 without creating a result.

## Proposed internal routes

Backend adapter target: `POST {AI_ENGINE_BASE_URL}/internal/v1/answers`, `/internal/v1/analyze`, and `/internal/v1/explain`. An injectable HTTP adapter now implements these routes, but it remains disabled unless both `AI_ENGINE_BASE_URL` and `AI_ENGINE_SERVICE_TOKEN` are set. In production, the base URL must use HTTPS. The service token is held only by Backend; it is never returned to React or logged. The adapter sends a fresh `X-Request-Id` per call and does not retry.

## Request envelopes

- `answers`: the versioned `AIAnswerRequest` already defined in `src/modules/public-api/ai-engine/ai-answer.contract.ts` (`question`, `jurisdictions`, `language`, optional engine/scope/filters/preferences/conversation id).
- `analyze`: `{ "query": string, "jurisdiction": "HT" }` (public route currently supplies `query`; adapter adds the only supported jurisdiction `HT`).
- `explain`: `{ "text": string, "jurisdiction": "HT" }`.
- Include a generated correlation id in `X-Request-Id`; do not log user facts, question text, prompts, attachments, access tokens or provider credentials.
- `AI_ENGINE_ANSWER_TIMEOUT_MS` defaults to 15000; `AI_ENGINE_ANALYSIS_TIMEOUT_MS` defaults to 30000 and applies to analyze/explain. Both must be 100–120000 milliseconds.

## Response envelopes

- `answers`: `AIAnswerResponse`. A successful response must include status, answer, jurisdictions, citations and limitations.
- `analyze`: `AIAnalysisResponse`, matching the existing Frontend structured analysis contract: `case_summary`, `possible_qualifications`, `scenarios`, `limitations`, `clarification_questions`.
- `explain`: `{ "explanation": nonEmptyString }`.

Every citation must identify a persisted source/chunk and its version. The Backend must confirm cited IDs exist and are verified, current and in the requested jurisdiction before setting any verified flag or returning them as legal sources. Reject malformed envelopes and unsupported citations with a generic server error; never silently repair legal references or fabricate a fallback.

## Reliability and errors

Use a bounded configurable timeout; default target 15 seconds for answers and 30 seconds for structured analysis. Do not retry non-idempotent requests automatically. Map a missing service or timeout to structured 503, provider throttling to 503/429 according to the public policy, invalid service output to generic 502/500 without provider internals. Preserve a correlation id across the public request and internal call.

## Files

No file payload is accepted by the current Backend. A future contract should pass a private storage object id and owner-bound authorization reference, not a public URL or unchecked browser filename. Upload scanning, extraction and page/section provenance must complete before the model can cite the uploaded material. No file operation may be labelled analyzed/indexed before it has actually completed.

The adapter is a transport integration only, not an AI engine or evidence of a running AI service. Keep it disabled until endpoint identity, TLS, schemas and citation behavior have been agreed with the AI service and tested end to end. Without configuration, the Backend continues to return its structured 503.
