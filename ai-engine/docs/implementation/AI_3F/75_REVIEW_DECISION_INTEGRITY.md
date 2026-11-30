# AI.3F — Review decision integrity plan

**Status: design and test plan only.** Approval is absent; no review writer or decision record was created.

## Proposed event semantics

Keep a durable append-only event sequence per source/chunk subject and decision kind. Each event records subject ID, exact lowercase SHA-256, metadata contract version, decision kind/status, monotonic revision, trusted reviewer principal, recorded time, evidence references, reason, and optional prior decision being revoked/superseded. A transaction locks the decision subject while assigning the next revision. The current decision is the highest revision for the exact subject/hash/kind; timestamps are audit data, not the only ordering mechanism.

Approval, rejection, hold and revocation vocabulary must be approved by legal/security owners. A revocation appends a new event and leaves previous decisions intact. New source bytes or chunk content start a new identity and require new reviews. Embedding/config changes make old embeddings stale by exact joins; they do not rewrite legal decisions.

## Reviewer and service authority

- Derive actor ID from the validated authenticated principal in NestJS; reject caller-supplied identity or role fields.
- Require an explicitly approved permission model (`sources:verify`, `corpus:review`, `legal:approve`, `legal:revoke` are proposals only), MFA/assurance policy, reviewer assignment and training/competency checks.
- Existing `legal_expert` role and `legal:read` permission do not establish approval authority. Current code has no legal approval/revoke endpoint.
- AI Engineer, embedding worker, importer, FastAPI and ordinary admin must have no legal approval authority. FastAPI must have no DML grant on decision/evidence tables.
- Persist only a durable principal reference and audit context approved by privacy owners; never store tokens or whole authentication claims.

## Database and application safeguards to implement later

- FK to source and optional chunk, with constraint that a chunk decision's chunk belongs to its source.
- Hash/contract/status checks; completed decision requires reviewer/time/evidence; rejection or revocation requires a reason.
- Evidence rows reference exactly one decision and are immutable; evidence subject hash must match the decision subject when file-bound.
- Application grants deny UPDATE/DELETE. Consider a defensive trigger only after a DBA reviews owner/bypass implications. Database owner/break-glass remains capable and must be separately audited.
- Use a transaction for decision plus evidence inserts; any failure rolls back both.
- Keep `AdminAuditLog` supplementary; it is not the source of review decisions or evidence.

## Negative test design (not executed)

1. Unauthenticated or expired principal cannot create a decision.
2. Authenticated user without exact permission/MFA cannot approve or revoke.
3. Body actor/role override is rejected and audit actor remains verified principal.
4. FastAPI/service role cannot insert/update/delete decision/evidence.
5. Duplicate or out-of-order decision revision fails; concurrent decisions serialize or one transaction conflicts.
6. Hash mismatch, unsupported contract, missing reviewer, missing evidence, invalid status/reason and cross-source chunk FK fail.
7. Update/delete of an existing decision/evidence row fails for runtime roles; previous revisions remain queryable after revocation.
8. Failed evidence insert rolls back the decision insert.
9. Source version or content change cannot inherit a prior approval; stale embedding is excluded.

No identity, evidence, legal meaning, or source approval was fabricated. These tests require explicit schema approval and a separate isolated database authorization before implementation.
