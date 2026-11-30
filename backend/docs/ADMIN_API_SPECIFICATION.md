# Admin API specification and implementation status

## Current state

The Frontend has dynamic CRUD clients under `/api/v1/admin/*` for users/subscriptions, AI models/jobs/deployments, corpora/datasets/documents/indexes/legal reviews, monitoring, security, settings and integrations. There is no matching Backend admin module. Do not treat frontend role gating, MFA screens or local demo data as server authorization or successful persistence.

The Backend's `/users` routes are separately protected by `AuthGuard` and `RolesGuard`; administrative list/get/delete routes require the `admin` role from authenticated Supabase `app_metadata.roles`. They do not implement the Frontend `/api/v1/admin/users` pagination/CRUD contract.

## Required authorization policy before implementation

- Resolve roles/permissions only from trusted server-validated identity metadata or a server-owned role table. Never accept role names from request bodies or browser storage.
- Enforce permission per route and operation; reads and writes must have separate scopes.
- Require audit events for role changes, source verification/publication, ingestion triggers and security changes. Audit records must exclude legal prompt contents and secrets.
- Scope every user-facing record to its owner. Return 404 for inaccessible owner-scoped resources where that avoids IDOR disclosure.
- Require MFA for privileged operations if the identity provider provides a server-verifiable assurance claim; the Frontend-only MFA state is insufficient.

## Recommended first usable slice

Implement only the operations supported by existing data: source list/detail, review/verify source, and a separately authorized offline import trigger. Do not expose generic CRUD for model training, billing, security sessions, or telemetry until those domain services and data stores exist. Use explicit DTOs, pagination, optimistic concurrency where needed, audit trail, and an integration test proving non-admin rejection.

## Status

Not implemented for `/api/v1/admin/*`. No admin write route should be connected to production until server-side permission tests and audit persistence pass.
