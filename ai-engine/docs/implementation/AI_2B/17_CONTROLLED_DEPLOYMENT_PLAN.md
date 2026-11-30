# AI.2B.3 — Controlled pgvector deployment plan

**Status:** implementation plan only; no database, role, credential, migration file, or schema was changed.  
**Current verdict:** **D — environment identity or classification unresolved.** The project reference matches the owner-supplied value (AI.2B.2), but the hosted environment is not classified as development, staging, or production.

## Approval gate — mandatory before any remote DDL

The owner must provide one explicit declaration with every field below. The project reference is already supplied as `mngoianmkooynrnaoawc`; the other approvals remain outstanding.

```text
EXPECTED_SUPABASE_PROJECT_REF=mngoianmkooynrnaoawc
ENVIRONMENT_CLASSIFICATION=DEVELOPMENT | STAGING | PRODUCTION
INTENDED_USE=<specific workload and data class>
AUTHORIZE_SCHEMA_MODIFICATIONS=YES | NO
APPROVED_MIGRATION_MECHANISM=TypeORM migration <release/commit identifier>
```

Accept only the exact environment classifications `DEVELOPMENT`, `STAGING`, or `PRODUCTION`. Confirm the declared ref against the connection identity and an owner-approved environment inventory before proceeding. A project label or ref alone does not establish environment class. If any field is missing or inconsistent, stop before database modification.

For **PRODUCTION**, require a separate deployment approval, a verified backup/PITR and restore procedure, a reviewed maintenance/rollback plan, and a production change window. Do not infer production approval from the schema authorization field alone.

## Current preflight evidence

- Remote Supabase project reference matched the owner-supplied expected reference; direct Supabase endpoint, not a pooler.
- PostgreSQL 17.12; strict CA-verified TLS; `rejectUnauthorized=true`.
- `public` contains no application relations and no TypeORM migration table.
- pgvector is available but not installed.
- Nine local TypeORM migrations are present and none is recorded in a remote TypeORM history table.
- The environment remains unclassified; do not execute the existing chain or a vector migration on this basis.

See [14_AUTHORIZED_PROJECT_IDENTITY.md](14_AUTHORIZED_PROJECT_IDENTITY.md), [15_MIGRATION_HISTORY_RECONCILIATION.md](15_MIGRATION_HISTORY_RECONCILIATION.md), and [16_DATABASE_ENVIRONMENT_APPROVAL.md](16_DATABASE_ENVIRONMENT_APPROVAL.md).

## Controlled execution sequence after approval

1. **Freeze inputs:** record the approved project ref, environment class, intended use, schema authorization, reviewed source commit, and migration mechanism in the release record.
2. **Re-check identity and strict TLS:** use the approved deployment environment and CA. Refuse execution on mismatch, missing CA, TLS verification disablement, or an unknown endpoint.
3. **Reconcile the baseline:** inspect schema objects, ownership, extensions, grants, policies, and history read-only. Compare actual catalog state with all nine local migration expectations. Stop if any partial objects, history mismatch, or unexpected application data appear.
4. **Decide the existing chain:** the nine migrations are not assumed to be safe or required merely because `public` appeared empty. Have the owner approve whether this target is a fresh application database and review the full chain, especially destructive rollback paths and backend-only RLS assumptions.
5. **Prepare an isolated deployment rehearsal:** reproduce the approved baseline on a disposable PostgreSQL 17/Supabase-compatible database; exercise the complete proposed TypeORM sequence and then the additive vector migration. Review SQL and resulting catalog state.
6. **Provision identities separately:** use the role plan in [18_ROLE_AND_PERMISSION_PLAN.md](18_ROLE_AND_PERMISSION_PLAN.md). Do not use `postgres`, a superuser, or a `BYPASSRLS` identity as a permanent NestJS or AI Engine credential.
7. **Deploy through TypeORM only:** run the reviewed migration release with a short-lived migration identity, explicit migration transaction policy, strict TLS, and captured logs that redact connection details. Do not repair the TypeORM history manually.
8. **Verify:** perform the acceptance checks in [20_DEPLOYMENT_ACCEPTANCE_CHECKLIST.md](20_DEPLOYMENT_ACCEPTANCE_CHECKLIST.md), including app-role denials and vector persistence across independent connections. Record results before enabling traffic.

If a step fails, stop and preserve the failure evidence. Do not auto-run `down`, edit migration history, delete existing data, or retry against another target without renewed approval.

## Ownership decision

NestJS/TypeORM owns application schema and migration history. Supabase's local CLI configuration is explicitly local E2E-only (`juripredict-e2e-local`) and the repository contains no `supabase/migrations` application files. Supabase-managed schemas and their provider histories remain Supabase-owned. The AI Engine currently defines an embedding record contract and repository protocol but no active PostgreSQL adapter; embedding generation should return records through the private NestJS boundary unless a separate direct-DB design is reviewed and approved.
