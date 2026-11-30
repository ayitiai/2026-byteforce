# AI.2B.4 — Acceptance report

> Historical AI.2B.4 checkpoint. Current test setup and outcomes are recorded in [AI.2B.5 acceptance](32_AI_2B_5_ACCEPTANCE_REPORT.md).

**Status at that checkpoint: incomplete; do not mark AI.2B.4 complete.**

| Acceptance item | Result |
|---|---|
| Development project authorization | Supplied in the task brief; recorded reference is `mngoianmkooynrnaoawc`. |
| Fresh project identity/TLS/version confirmation | Not completed; DNS failure prevented connection. Prior reports are historical evidence only. |
| Nine baseline migrations reviewed | Yes, statically; see report 21. |
| Baseline migrations reconciled/applied | No. Fresh migration status unavailable; none applied. |
| `legal_source_chunk` mapping | Verified in local entity and migration: `public`, UUID `id`; remote existence not freshly verified. |
| pgvector migration | Authored; not applied. |
| Embedding entity/table | Entity/repository/migration authored; table not created. |
| Real E5 vectors persisted/retrieved | No. |
| Real similarity searches | No. |
| Real PostgreSQL integration tests | Added in `backend/test/vector-storage.database.e2e-spec.ts`, but not run; `TEST_DATABASE_URL` is unavailable. |
| Real E5 vector persisted | No; the AI Engine's existing opt-in test only validates embeddings in memory. |
| Unauthorized role/permission changes | None made. |
| Backup artifact and restore procedure | No artifact produced; backup gate remains open. |

The TypeScript backend build passed with `npm.cmd run build`. The real PostgreSQL e2e command was attempted, but the repository guard stopped before connecting because `TEST_DATABASE_URL` is unavailable. A remote TypeORM `migration:show` attempt failed at DNS resolution (`ENOTFOUND`) before reaching PostgreSQL. No database changes, data reads, backups, or model downloads occurred. The only observed runtime limitation carried forward from prior catalog inspection is the privileged `postgres` connection's `BYPASSRLS`; current effective grants and API exposure remain unverified.

To finish acceptance, restore target connectivity, repeat the approved-reference and strict-TLS preflight, verify PostgreSQL 17.12/current schema/registry and all nine migration expectations, create and verify an authorized backup, confirm the remote environment and API exposure, reconcile baseline history, apply required TypeORM migrations through an approved remote-capable TypeORM release path, then run real-model/real-PostgreSQL tests with non-legal fixtures and independent connections. Report exact applied migration versions and extension/table observations. Never infer completion from a successful build.
