# AI.3E — Eligibility decision audit model

## Decision model

Eligibility must be an immutable, append-only sequence, not a mutable boolean. Each source/chunk review decision records a stable ID, source version ID, optional chunk ID, decision kind, contract version, status, exact subject SHA-256, reviewer principal, timestamp, evidence references, and rejection/revocation reason. A monotonically increasing per-subject decision revision is allocated while locking the source or chunk row. The current decision is the last revision for that kind and exact source hash; no timestamp-only tie-breaker, last-write-wins update, or hash transfer is permitted.

An eligibility approval is a derived conclusion recorded explicitly as an eligibility decision after all provenance, legal applicability, extraction/OCR, segmentation and chunk gates are approved for the same hash and contract. New source bytes create a new `legal_source` version row and reset all review gates to pending. Existing decisions stay attached to the old version and are never copied. Chunk content changes create a new chunk row/checksum and require new chunk approval and embedding. Model/config change makes old embeddings non-current by exact join; it does not retroactively erase reviewer history.

## Who may decide (proposed policy; not implemented)

- **Provenance verification:** a named provenance/data reviewer with a dedicated `sources:verify` grant, evidence linked to the exact hash.
- **Legal applicability, amendment/supersession effect, consolidation, and final RAG eligibility:** a designated legal reviewer with `legal:approve` (and `legal:revoke` for revocations), strong authentication/MFA, and a reviewed human competency/assignment process. `legal_expert` role alone is not sufficient until a dedicated permission and legal governance are approved.
- **Extraction/OCR/segmentation/chunk review:** a trained technical reviewer with a dedicated `corpus:review` permission. Technical review cannot grant legal applicability or final eligibility.
- AI Engine, embedding jobs, importer, client, database projection and ordinary admins cannot create legal approvals. Admin/security operators may place an emergency operational hold through a separately authorized control but cannot convert it into legal approval.

The existing admin routes expose source reads gated by `legal:read`; the inspected route set has no legal approval/revocation write endpoint or dedicated approval permission. AuthGuard derives identity/roles/permissions from validated Supabase user metadata; authorization for a future decision must use these trusted claims, never request-body actor/role fields. Record the authenticated principal ID and authorization context needed for later audit, not access tokens or full claims/PII. Confirm mapping from Supabase subject to the internal `user.id` before using an FK; the `UserEntity` mapping alone does not prove account provisioning or legal reviewer identity.

## Revocation and audit

Revocation/supersession appends a new decision that identifies the prior decision, exact source hash, actor, timestamp, evidence and reason. It does not update/delete the old approval or rewrite the PDF. Revalidation selects the current decision and rejects the prior state immediately. A newer source version does not overwrite older decisions; it starts pending.

Restrict UPDATE/DELETE on decision and evidence tables for application roles. Use append-only service methods, DB grants and, if approved, defensive triggers; retain an administrative break-glass path with separately audited access. `AdminAuditLog` currently provides a content-free privileged action ledger but has no FK to legal decisions; use it as supplementary access/action audit and reference the decision ID rather than duplicating evidence or decision state.

## Data integrity controls

- Unique `(source_id, decision_kind, decision_revision)`; source/hash/contract match checked by composite FK where feasible or a transactionally enforced service plus DB constraint.
- Chunk decisions must reference a chunk under the same source row; evidence is child rows with exact `subject_sha256`.
- Approved status requires reviewer reference, timestamp and hash-bound evidence. Rejected/revoked status requires a reason. Pending status cannot carry completed approval attestations.
- Eligibility requires all required latest decisions current for the same hash and supported contract. Unknown kind/status/version or absent records reject.
- Record actor ID as immutable reviewer reference; only trusted authenticated principal and permission checks may populate it.

DB constraints cannot prove a human read the source correctly, has legal competence, or that an official source is authoritative. Those remain legal governance and evidence-review requirements.
