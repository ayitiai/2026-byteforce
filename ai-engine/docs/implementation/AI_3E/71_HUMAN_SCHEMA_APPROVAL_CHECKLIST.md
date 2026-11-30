# AI.3E — Human schema approval checklist

**Approval status: pending.** This checklist prepares review; it is not an authorization to create or run migrations.

## Technical schema review

- [ ] Confirm `legal_source` row/version semantics; stable `sourceIdentifier`; document version and hash identity; uniqueness and duplicate cleanup rules.
- [ ] Confirm every field mapping to existing title/type/jurisdiction/version/URL/publication/effective/repeal fields and how legacy `inForce` / `verificationStatus` become non-authoritative compatibility projections.
- [ ] Approve review/evidence/relationship/chunk/embedding tables, FKs, delete behavior, unique and check constraints, index plan, and transaction/locking strategy for decision revisions.
- [ ] Confirm status enum/check vocabulary and contract-version evolution policy; unknown versions must fail closed.
- [ ] Confirm source/version/chunk immutability and the redesigned importer; prove no update/delete/replacement of approved evidence or original PDFs.
- [ ] Confirm exact embedding checksum meaning, source-version binding, model/config uniqueness, stale-row filtering and derived embedding status.
- [ ] Review TypeORM entity/migration metadata equivalence and query plan using only an isolated test database after migration authorization.

## Legal semantics and reviewer governance

- [ ] Define acceptable official provenance evidence, file identity, acquisition source and redistribution rights for each future corpus item.
- [ ] Define legal statuses and how publication/effective/repeal dates, supersession, amendments, consolidation and historical as-of queries are interpreted.
- [ ] Identify who is legally authorized to approve applicability, relationships, final RAG eligibility, rejection and revocation; establish independent review/dual-control needs.
- [ ] Define evidence requirements and hash binding for provenance, legal, OCR, extraction, chunk and eligibility decisions.
- [ ] Define how reviewer competence/assignment is verified, how Supabase subject maps to a durable actor record, and how role changes/revocation affect prior decisions.
- [ ] Confirm no schema or automated process can create legal approval from a URL, `inForce`, an embedding, an AI Engineer/admin role, or FastAPI output.

## Security, RLS and access

- [ ] Identify data/table owner and exact table grants for NestJS, reviewer actions, FastAPI and DBA/break-glass.
- [ ] Replace or explicitly contain the `postgres`/`BYPASSRLS` application identity; prove each role's effective privileges in an isolated database.
- [ ] Approve RLS enable/force policy, no browser-role access, append-only decision/evidence controls, and FastAPI SELECT-only access.
- [ ] Decide whether FastAPI reads base tables or a restricted eligibility view; review view security mode and leakage.
- [ ] Verify reviewer authorization via trusted principal + dedicated permission + MFA and content-free audit logging. No frontend/direct database write path.

## Data integrity, operations and rollback

- [ ] Approve legacy backfill to pending/ineligible only; review row collision/duplicate preflight and preservation policy.
- [ ] Confirm migration ordering, lock/index strategy, compatibility window, application rollout, FastAPI schema/query update, and feature-disabled behavior.
- [ ] Confirm rollback preserves source versions, decisions, evidence, chunks and embeddings; prefer forward repair/disable-read path over destructive `down`.
- [ ] Produce and verify backup/restore evidence and retention plan before any remote or development migration authorization.
- [ ] Verify target project/environment identity using approved read-only procedures at a later authorized phase; no target was inspected in AI.3E.
- [ ] Rehearse migration and revalidation on an isolated local DB with synthetic data only, including denial/RLS, revocation, stale hash, rollback and restore.

## Separate approvals

| Approval class | What it authorizes | Current status |
|---|---|---|
| Technical schema approval | Model, constraints, indexes, compatibility and migration design | Pending. |
| Legal approval | Source-specific legal/provenance/applicability decisions | None; no source is RAG eligible. |
| Security/data approval | Reviewer authorization, RLS/grants, retention and identity | Pending. |
| Operational authorization | Target environment, backup, migration execution and rollback window | Not requested or granted in this phase. |

No migration may proceed based solely on a completed checklist or a technically valid schema. Require explicit approval for each class and explicit execution authorization in a later phase.
