# AI.2B.7C — PostgreSQL Backup Dependency Analysis

**Final status: DEPENDENCY_UNDERSTOOD**  
**Scope:** static archive/report review and previously recorded read-only local extension availability evidence  
**Supabase DEVELOPMENT:** not accessed

## Summary

The rehearsal failure is explained by the archive’s `supabase_vault` extension entry. The source database had `supabase_vault` 0.3.2 installed in schema `vault`; the isolated PostgreSQL 17.12 image used for the rehearsal does not provide that extension. PostgreSQL therefore could not execute the extension creation statement. The rehearsal used one transaction, so the error rolled back the schema work and left the target empty, as recorded in report 35.

The archive itself was readable. The failure is a target capability mismatch, not evidence that the archive is corrupt. A full Supabase-schema restoration requires an isolated target with compatible Vault support and compatible Supabase-managed objects. A `public`-only rehearsal has limited value here because the source inventory contains no JuriPredict business tables and its `public.migrations` table is empty.

## Evidence inspected

- Prior `pg_restore --list` output and archive metadata recorded in [35_BACKUP_RESTORATION_REHEARSAL.md](35_BACKUP_RESTORATION_REHEARSAL.md): custom archive; source PostgreSQL 17.12; export client 18.7; archive timestamp `2026-11-29 23:09:32`; header says 607 TOC entries and the listing contained 600 numbered records. The discrepancy remains unresolved.
- Archive TOC findings recorded in report 35: schemas `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `public`, `realtime`, `storage`, and `vault`; extension entries for `pg_stat_statements`, `pgcrypto`, `supabase_vault`, and `uuid-ossp`; no `vector` extension entry.
- Vault-related TOC entries observed: `SCHEMA vault`, `EXTENSION supabase_vault`, and the extension comment. The TOC did not list separate Vault `FUNCTION`, `TYPE`, `TABLE`, `VIEW`, or `TABLE DATA` entries. This is consistent with these being extension-owned objects created by the extension, rather than independent archive objects. No Vault row contents were inspected.
- Source catalog evidence in [33_REMOTE_SCHEMA_PREFLIGHT.md](33_REMOTE_SCHEMA_PREFLIGHT.md): `supabase_vault` 0.3.2 in schema `vault`; relation `vault.secrets` (with primary key and unique name index); view `vault.decrypted_secrets`; the `secrets` columns include encrypted `secret`, `key_id`, and `nonce`, with nonce defaulting to `vault._crypto_aead_det_noncegen()`.
- Rehearsal evidence in report 35: local PostgreSQL 17.12 image lists `pg_stat_statements`, `pgcrypto`, `uuid-ossp`, and `vector` as available, but not `supabase_vault`; the restore stopped with `extension "supabase_vault" is not available`. Its single transaction rolled back; post-attempt read-only inspection found zero non-system relations and no non-`plpgsql` extensions in the target.
- Report 33 found no JuriPredict business objects in `public`, only the empty TypeORM `public.migrations` registry. The ten local TypeORM migrations do not directly reference `vault` in the inspected source files.

The archive files were not modified in this phase. The previous reports’ archive hashes remain the evidence of their integrity; no new hash was generated here.

## Dependency chain

```text
archive TOC: EXTENSION supabase_vault (source version 0.3.2, schema vault)
  -> target needs the PostgreSQL-compatible supabase_vault control/install files
     and extension library
  -> rehearsal image does not list supabase_vault in pg_available_extensions
  -> CREATE EXTENSION cannot be completed
  -> extension-owned Vault objects cannot be established
  -> schema restore exits with error; single-transaction rollback leaves target empty
```

Vault’s extension-owned surface includes its `vault` schema, encrypted-secret table, decrypted-secret view, and functions such as `create_secret`, `update_secret`, and the crypto helpers used by its schema. The archive TOC’s lack of individual member-object entries means those definitions are supplied by the extension installation. The source catalog shows `vault.secrets.nonce` directly depends on `vault._crypto_aead_det_noncegen()`.

The official [Supabase Vault documentation](https://supabase.com/docs/guides/database/vault) describes Vault as a PostgreSQL extension that stores encrypted secrets and exposes a decrypted view. The [official Vault repository](https://github.com/supabase/vault) documents the extension and its SQL interface. A PostgreSQL logical dump includes extension declarations and database objects/data, but not the server-side extension binaries. The logical export also does not include the Supabase project’s control-plane configuration or establish that the destination has the project key material needed to decrypt Vault secrets. Accordingly, schema compatibility alone would not prove Vault secret recoverability.

### Scope of impact

- **Directly affected:** Supabase-managed Vault functionality and its extension-owned objects.
- **Project-owned database objects:** none were found in `public` that directly depend on Vault; the inspected TypeORM migrations do not reference it. This narrows database-level impact but does not prove that application runtime configuration or external services never use Vault secrets.
- **Vault data:** the TOC had no separate `TABLE DATA - vault.secrets` entry. This report does not infer whether the source table was empty or whether secret values are recoverable. No row values or secrets were inspected.
- **Other Supabase schemas:** the archive also contains Supabase-managed schemas and extensions; Vault is the first observed blocker, not proof that every remaining managed object will restore unchanged in a generic PostgreSQL image.

## Safe strategy assessment

| Strategy | Scope and requirements | Risks / omissions | Integrity validation |
|---|---|---|---|
| **A. Compatible Supabase local environment** | Restore only in a new, isolated local Supabase stack or other explicitly compatible environment matching PostgreSQL 17 and Vault 0.3.2 (including its server-side package). Keep it disconnected from remote projects and use reviewed role/ownership handling. | Supabase-managed schema/version differences, role/ACL conflicts, and other extension dependencies may still block restore. Does not automatically recover Supabase control-plane settings, Storage object bytes, or the Vault root key. Never apply `roles.sql` blindly. | Can validate database schema and, if authorized key material is available without exposing it, controlled Vault decryption checks. Secret-free checks should avoid returning secret values. |
| **B. Scoped project-owned schema restore** | Derive and review a restore selection for `public` only, into a new isolated local database; do not change the archive. | Source `public` contains only empty `migrations`, so this cannot validate application tables, business data, or Supabase-managed schemas. It does not solve full-backup recovery. | Can validate parsing/creation of the TypeORM migration registry and its recorded empty state only. No data integrity beyond that. |
| **C. Exclude proven nonessential managed objects for a partial restore** | Build a reviewed TOC selection for a clearly defined partial objective, omitting only objects shown to be unrelated to project-owned objects. | Removing or editing the Vault extension entry blindly is unsafe: member objects are extension-owned, callers could exist outside the inspected project schema, and omission loses Vault functionality/data. Require dependency review and human approval before any such restore. | Validates only the explicitly retained subset; cannot be represented as a complete backup restore. |
| **D. Archive-level validation without restoration** | Use `pg_restore --list`, checksums, archive metadata, and SQL extraction/read-only inspection. | Does not prove that a target can execute the schema or restore row data. | Confirms archive readability and file integrity only. These checks were already completed in reports 34–35. |

No restoration strategy was executed in this phase. No `pg_restore` command was run during this analysis, and no further full restore is recommended in the generic local image.

## Recommended next action

For a full logical-database recovery rehearsal, first decide whether restoring Supabase-managed Vault and other managed schemas is part of the required recovery objective. If it is, prepare a **new isolated compatible Supabase local environment** with verified PostgreSQL and extension versions, then review its role and key-material requirements before separately authorizing a rehearsal. If the immediate objective is only to check the project-owned schema, a separately authorized `public`-only rehearsal is narrow and safe but has little validation value because `public` contains only the empty migration registry.

Do not strip the Vault extension entry or claim the dump is fully recoverable without establishing Vault data and key requirements. The backup is a PostgreSQL logical export, not a complete Supabase project backup.

## Changes and authorization

- No Supabase connection or remote database operation occurred.
- No database, container, backup artifact, role file, or archive object was modified.
- No extension was installed; no migration, DDL, DML, or restoration was executed.
- This analysis does not authorize a restore or migration.

## References

- [AI.2B.6 remote schema preflight](33_REMOTE_SCHEMA_PREFLIGHT.md)
- [AI.2B.7A backup export report](34_BACKUP_EXPORT_REPORT.md)
- [AI.2B.7B restoration rehearsal](35_BACKUP_RESTORATION_REHEARSAL.md)
- [Supabase Vault guide](https://supabase.com/docs/guides/database/vault)
- [Supabase Vault source repository](https://github.com/supabase/vault)
