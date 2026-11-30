# Conversation API specification and implementation status

## Current state

The Frontend stores conversation state locally and sends the current turn to `POST /api/v1/answers`. The Backend has no persistent conversation/message entities or history routes. `/answers` is an injectable AI boundary whose default implementation returns 503; it does not persist a false completed response. Do not claim server history exists.

## Proposed owner-scoped API

After a retention and privacy decision, add authenticated routes:

- `POST /api/v1/conversations` — create an owned conversation with jurisdiction/language metadata.
- `GET /api/v1/conversations?page=&limit=` — list only the caller's non-archived conversations.
- `GET /api/v1/conversations/:id` — return bounded message history and citation metadata after owner check.
- `POST /api/v1/conversations/:id/messages` — persist a user message as `pending`, invoke AI, then atomically persist either an assistant response as `completed` or a retryable failure as `failed`.
- `POST /api/v1/conversations/:id/archive` — owner-scoped soft archive; hard deletion requires an explicit retention policy.

Use UUID IDs, database owner constraints, bounded history (for example latest 20 turns), request idempotency, and no transcript content in logs. `ephemeral=true` must bypass persistence completely, including attachments and AI request logs. If AI is unavailable, preserve only user-authored pending/failed state according to user consent; never create an assistant answer or completed status.

## Tests required before release

Prove cross-user list/get/message/archive requests cannot read or mutate data (IDOR), verify ephemeral messages leave no rows, and test concurrent idempotent sends and AI failure transitions against PostgreSQL.

## Status

Not implemented. Frontend/browser-local persistence is not server conversation history.
