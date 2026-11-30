# AI.3F — TypeORM persistence implementation status

**Status: not implemented — approval gate blocked.** This report is the implementation plan required by the no-approval branch; it is not an entity or migration specification with execution authority.

## Intended model after approval

Use `legal_source` rows as immutable source versions, as recommended in AI.3E. Extend the existing source row with stable source identifier, exact SHA-256, metadata contract version and missing provenance/applicability/extraction fields. A changed source file creates a new source row and new chunks; it must not update a reviewed row or reuse its approvals.

Add normalized append-only review-decision and evidence entities. Add a source-version relationship entity. Add chunk hash/page/extraction provenance and a chunk-decision FK to existing chunks. Bind embeddings to source/hash/version or enforce an exact parent join; preserve current model/revision/dimension/config/checksum fields. Do not add a mutable `ragEligible` switch as legal authority. Missing legacy evidence remains pending/ineligible.

## Required implementation order after explicit approval

1. Reconfirm the exact approved schema revision and local database target; never use remote settings.
2. Prepare entity metadata and migration ordering for a new schema version; retain all old read paths during transition.
3. Implement append-only decision/evidence services and authorization boundary before creating any approval-capable write path. No synthetic fixture can create a legal approval.
4. Redesign importer to append source/chunk versions; remove update/delete replacement behavior for reviewed rows.
5. Implement exact version/hash/checksum lookup and only then connect AI.3D's `RetrievalEligibilityLookup` interface.
6. Verify constraints, grants/RLS, rollback and revalidation against a newly isolated local PostgreSQL database, separate from AI.2B.5's test DB and AI.2B.7B's retained recovery target.

## Integrity requirements for code review

- Transactions lock a source/chunk subject while assigning a monotonic decision revision.
- App-facing API cannot provide actor ID, reviewer role, decision revision or approved state; service derives actor from verified authentication and enforces dedicated permissions.
- Decision and evidence repositories expose create/read only to ordinary application/reviewer roles; no update/delete path.
- Source, chunk, evidence and embedding references use restrictive FKs for reviewed data; legacy cascades require a reviewed transition.
- Database `synchronize` remains disabled. TypeORM entity metadata must exactly match approved migration DDL.

No source code, entity, migration, test DB, or existing data was changed in AI.3F. This report provides no schema, legal or migration approval.
