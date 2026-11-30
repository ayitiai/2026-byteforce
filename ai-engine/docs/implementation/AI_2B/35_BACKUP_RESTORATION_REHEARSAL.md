# AI.2B.7B — Isolated PostgreSQL Backup Restoration Rehearsal

**Final status: BLOCKED**  
**Scope:** local restoration rehearsal only  
**Supabase DEVELOPMENT:** not accessed during this phase and not modified

## Summary

The four backup artifacts passed checksum verification against [report 34](34_BACKUP_EXPORT_REPORT.md). PostgreSQL 18.7 `pg_restore` read the custom archive and extracted its schema. A new, empty database was created inside the verified local PostgreSQL 17.12 test container. The schema-only restore stopped at the Supabase-specific extension `supabase_vault`, which is not available in that container.

The schema script was applied with `ON_ERROR_STOP` and a single transaction. PostgreSQL rolled the transaction back; a read-only check found zero non-system relations and zero non-`plpgsql` extensions in the target afterward. No data SQL or role SQL was applied. The database and container are retained for operator review.

## Phase 1 — Backup integrity

The protected export directory is `C:\workspace-development\juripredict-backups\20261129-230548\`. The report, artifact filenames and SHA-256 hashes were checked; all four files were present, non-empty, and matched report 34.

| Artifact | Bytes | SHA-256 match |
|---|---:|---:|
| `database.dump` | 405,837 | `9c9ce9c8c5c9ce4f3210d33eb2bcd0578cb8e6ba7b0fbf80e49edca0b0ce3733` |
| `roles.sql` | 5,972 | `c4399138da08cef6f0f48f27049526e4e514ce78d51b599e77afbdd5164d1311` |
| `schema.sql` | 334,886 | `c1e6b046220cf35451d19d91187025adbe314decb2377f6295eb01fcc1317bdb` |
| `data.sql` | 27,325 | `cdd65e57ada69584bf79f96ee4da7d20a3f57a405f469203c412b3dcb24ea701` |

`pg_restore 18.7 --list database.dump` succeeded. Archive header metadata: custom format, source PostgreSQL `17.12`, dump client `18.7`, creation time `2026-11-29 23:09:32`. Its header says `TOC Entries: 607`; the `--list` output contained 600 numbered records. This discrepancy is recorded for follow-up; it did not prevent `pg_restore` from reading the archive or extracting schema SQL.

The archive lists these schemas: `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `public`, `realtime`, `storage`, and `vault`. It lists extension entries for `pg_stat_statements`, `pgcrypto`, `supabase_vault`, and `uuid-ossp`; it contains no `vector` extension entry. This remains a PostgreSQL logical export, not proof of a complete Supabase project backup. See [report 34](34_BACKUP_EXPORT_REPORT.md) for full scope and platform exclusions.

## Phase 2 — Local isolation evidence

The existing AI.2B.5 PostgreSQL test container was inspected without printing its environment values.

| Property | Observed evidence |
|---|---|
| Container | Name `juripredict-ai2b5-pg17`; ID `44d19afa9707073692f906be0cf3c28593563e40d840a67e50a0f13a87034a1f` |
| Image / server | `pgvector/pgvector:0.8.7-pg17-trixie`; PostgreSQL `17.12 (Debian 17.12-1.pgdg13+1)` |
| Host exposure | Only `127.0.0.1:55432 → 5432/tcp` |
| Database storage | Docker tmpfs mounted at `/var/lib/postgresql/data`; no bind mounts or named volumes |
| Container environment | No `DATABASE_URL`, `SUPABASE_URL`, or Supabase endpoint value detected; no project credentials were mounted |
| Existing database names | `juripredict_ai2b5_test`, `postgres`, `template1`; the AI.2B.5 test database was not used |
| Database access for this rehearsal | `docker exec` plus PostgreSQL Unix-domain socket at `/var/run/postgresql`; no TCP connection to Supabase or any hosted database |
| Network mode | Docker `bridge`; the container has potential outbound network capability, but the restore commands used only the Unix socket and the container had no Supabase connection variables or mounted credentials |

The container’s local PostgreSQL reports `ssl=off`. For that reason the Windows PostgreSQL 18 client was not pointed at its TCP port: no TLS-verification exception or downgrade was used. `pg_restore 18.7` read/extracted the archive locally; `psql 17.12` consumed the schema SQL through the container’s local Unix socket. TLS does not apply to that local Unix-socket connection, and no TLS configuration was changed.

## Phase 3 — New target database

A read-only catalog query confirmed the unique target name did not exist. The rehearsal database `juripredict_backup_restore_20261129_230548` was then created from `template0` inside the local test container. Before restore, a read-only check confirmed PostgreSQL 17.12, zero non-system relations, and no installed non-`plpgsql` extensions. The existing `juripredict_ai2b5_test` database was not selected or modified.

## Phase 4 — Restore attempt and blocker

The host `pg_restore 18.7` extracted schema-only SQL from `database.dump` using `--no-owner --no-acl --exit-on-error`. The SQL was staged with restrictive permissions in the container’s existing PGDATA tmpfs. No row data was staged. Source `roles.sql` was not executed, and source ownership/ACL commands were excluded.

The one schema application command was:

```text
psql -h /var/run/postgresql -U postgres -d juripredict_backup_restore_20261129_230548 -X --single-transaction --set ON_ERROR_STOP=1 --file /var/lib/postgresql/data/restore-work/schema.sql
```

The command stopped at schema statement 117 with the sanitized error:

```text
ERROR: extension "supabase_vault" is not available
```

A read-only check of `pg_available_extensions` had already shown that this local pgvector image provides `pg_stat_statements`, `pgcrypto`, `uuid-ossp`, and `vector`, but not `supabase_vault`. `supabase_vault` is present in the source archive. PostgreSQL rolled back the single transaction on the error. No retry was made.

The restore ran as the local container’s `postgres` role because the source schema contains extension creation and managed objects requiring elevated extension privileges. The command used `--no-owner --no-acl`; it did not import any source Supabase role definitions or grants. A non-superuser restore of all source extension definitions was not a safe option in this container.

The successful-export log and a sanitized restore summary are in the protected backup directory (`export.log`, `attempt-history.log`, `restore-attempt.log`). They contain no connection strings, credentials, secrets, or row values. The initial `/dev/shm` staging path was not visible through Docker’s mount overlay; that attempt never reached PostgreSQL. The corrected staging used the PGDATA tmpfs. Temporary schema SQL was removed after the attempt; the database, container, and original backup artifacts were preserved.

## Phase 5 — Post-attempt validation

The post-error check was run in an explicit `READ ONLY` transaction over the local Unix socket:

| Check | Result |
|---|---|
| Target database | `juripredict_backup_restore_20261129_230548` |
| `transaction_read_only` | `on` |
| Non-system relation count | `0` |
| Non-`plpgsql` extension count | `0` |
| Data SQL applied | No |
| Source `roles.sql` applied | No |
| Source migration history | Not restored; no objects survived the rollback |
| RLS, indexes, constraints, functions after attempt | No restored objects to validate |
| Vector extension/type | Not part of source archive; target remained without it after rollback |

The source inventory in [report 33](33_REMOTE_SCHEMA_PREFLIGHT.md) and the export scope in [report 34](34_BACKUP_EXPORT_REPORT.md) were compared at the schema/extension level. The target has no restored schema inventory because the atomic restore rolled back. Data counts or representative records were not inspected or reported. No claims are made about successful restoration of Auth, Storage, Realtime, Vault, or Supabase platform configuration.

## Limitations and remaining work

- The custom archive is readable and its files pass checksums, but the full schema could not be restored in this local image because `supabase_vault` is unavailable.
- No table data was loaded, so row-count or representative-data consistency checks remain unperformed.
- Other Supabase-specific extensions or shared libraries may be additional blockers; the transaction stopped at the first unavailable extension.
- The TOC header/list count discrepancy (607 vs. 600 numbered records) remains unresolved.
- `roles.sql` was deliberately not run; it contains role definitions without passwords and may conflict with platform-managed roles on another Supabase project.
- The rehearsal did not test Storage object bytes or Supabase control-plane settings; they are outside this logical PostgreSQL archive.
- The test container uses Docker bridge networking and can theoretically egress. This restore used only its local Unix socket; no remote connection was attempted.

## Cleanup instructions

No database or container cleanup was performed. The dedicated empty target database and the existing test container remain available for review. The existing container also contains `juripredict_ai2b5_test`; do not remove the container as part of this rehearsal.

Only after separate operator approval, verify the exact container ID and target database name, then remove **only** `juripredict_backup_restore_20261129_230548` using the container’s local `dropdb` command. Do not target `juripredict_ai2b5_test`, do not remove the container, and do not delete the protected backup directory as part of that step. Any cleanup beyond the dedicated target database requires its own review.

## Development database and migration authorization

No Supabase connection was made in this restoration phase. The DEVELOPMENT database was not accessed or modified. No TypeORM migration, migration revert, synchronize, remote DDL/DML, or Supabase setting change was executed. **This phase authorizes no migrations.**
