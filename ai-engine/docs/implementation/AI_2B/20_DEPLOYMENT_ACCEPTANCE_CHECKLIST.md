# AI.2B.3 — Deployment acceptance checklist

Use this checklist only after the owner approval gate. Mark each result with evidence and the exact reviewed release commit. No item below was run as part of this planning task.

## Approval and target

- [ ] Owner declaration records `EXPECTED_SUPABASE_PROJECT_REF=mngoianmkooynrnaoawc` (or separately approved replacement).
- [ ] Environment is explicitly `DEVELOPMENT`, `STAGING`, or `PRODUCTION` in an approved environment inventory.
- [ ] Intended workload/data class is documented.
- [ ] Schema-modification authorization is explicitly `YES`.
- [ ] TypeORM is explicitly approved as migration mechanism and release commit is recorded.
- [ ] Live identity, database name, and TLS CA are rechecked; hostname/ref match approved target.
- [ ] `rejectUnauthorized=true`; no process or config disables TLS verification.
- [ ] For production: separate deployment approval, verified backup/PITR and restore rehearsal, maintenance window and rollback plan are approved.

## Migration and schema

- [ ] All nine existing TypeORM migrations are reviewed against the target schema and available history; partial objects and unexpected data are investigated.
- [ ] No manual TypeORM history repair is proposed or performed.
- [ ] `uuid-ossp`/`uuid_generate_v4()` dependency and schema resolution are verified.
- [ ] pgvector version/availability and permitted installation schema (`extensions`) are verified on the approved environment.
- [ ] Vector migration is additive and references the existing `legal_source_chunk`; it does not duplicate application tables.
- [ ] `vector(384)`, model/revision/config metadata, chunk/document checksums, pipeline versions, eligibility provenance, constraints, FK and idempotency key are reviewed.
- [ ] TypeORM column mapping and migration transaction behavior are proven in an isolated rehearsal.
- [ ] Index plan is measured; operator class, filter behavior and index build cost are documented.
- [ ] RLS remains enabled; no browser role receives application table access; explicit runtime policies are tested.
- [ ] Migration `up` succeeds in isolated rehearsal; rollback/forward recovery is reviewed without destructive auto-rollback.

## Role and access control

- [ ] Migrator identity is short-lived, separate from runtime, non-superuser, and unused after deployment.
- [ ] NestJS runtime has only explicit required DML; no DDL, `CREATEDB`, `CREATEROLE`, replication, or `BYPASSRLS`.
- [ ] AI Engine has no database secret unless separate direct access is approved; any optional role is limited to vector operations and cannot approve legal content.
- [ ] Test credentials target only an ephemeral isolated database.
- [ ] No DB credentials are present in frontend build variables or browser network payloads.
- [ ] Test effective grants and RLS behavior by connecting as each exact runtime role, not as owner or `postgres`.

## Functional and negative tests

- [ ] Extension check confirms approved version and `extensions.vector` type resolution.
- [ ] Insert a synthetic 384-value normalized E5 vector tied to a synthetic non-legal source/chunk fixture.
- [ ] Reject wrong dimension, NaN/Infinity, malformed checksums, unknown model revision, missing chunk FK, duplicate idempotency key, and unapproved/ineligible source.
- [ ] With the pinned real E5 model already approved and cached, generate an embedding from synthetic technical text and verify real persistence/round-trip. Do not download implicitly during deployment.
- [ ] Retrieval returns expected nearest synthetic fixtures with cosine ordering and filters the requested model ID/revision/preprocessing version.
- [ ] A new model revision remains separate and does not overwrite old records.
- [ ] Ineligible/unverified/unapproved rows cannot be retrieved or inserted by an untrusted role.
- [ ] Unauthorized browser roles, AI role, and unrelated application role are denied the operations outside their design.
- [ ] NestJS performs legal ownership/admin authorization; database vector match alone never grants case/source access.
- [ ] Commit then read from a separate connection to confirm durable persistence; rollback test transactions leave no fixture behind.
- [ ] No legally sensitive corpus is used unless legal review and corpus approval are recorded.

## Post-deployment review

- [ ] Capture TypeORM migration result/version, installed extension version, object ownership, grants, RLS flags/policies, and index definitions without logging secrets.
- [ ] Verify API health and safe failure behavior; monitor query latency, index build, and connection pool pressure.
- [ ] Confirm no local-only E2E Supabase stack was linked to or confused with the hosted project.
- [ ] Record final environment classification, deployment approver, evidence, and outstanding risk.
