# AI.2B.2 — Authorized Supabase project identity

**Date:** 2026-11-29  
**Identity result:** **MATCH**  
**Environment class:** **UNKNOWN**  
**Inspection mode:** PostgreSQL catalogs only, read-only transaction.

## Independent expected reference

The project owner supplied and approved `EXPECTED_SUPABASE_PROJECT_REF=mngoianmkooynrnaoawc` in the task conversation. This value was treated as independent approval input; it was not inferred from the active database connection.

## Observed metadata and comparison

| Metadata | Observation | Comparison |
|---|---|---|
| Expected project reference | `mngoianmkooynrnaoawc` (owner-supplied) | — |
| Reference extracted from PostgreSQL connection configuration | `mngoianmkooynrnaoawc` | Match |
| Reference extracted from Supabase API URL configuration | `mngoianmkooynrnaoawc` | Match |
| Reference parsed from direct Supabase PostgreSQL hostname | `mngoianmkooynrnaoawc` | Match |
| Connection hostname class | Direct Supabase hostname | No hostname value recorded |
| Pooler username metadata | Not applicable; connection is direct, not through a pooler | — |
| Database | `postgres` | — |
| PostgreSQL current/session user | `postgres` / `postgres` | — |
| PostgreSQL version | 17.12, 64-bit, aarch64 | — |

The direct-host parsing and configured URL references agree with the independently supplied expected reference. The hostname itself, full URLs, usernames beyond the current database role, passwords, and API keys are omitted.

## Environment classification

The connection is to a remote Supabase-hosted PostgreSQL endpoint. Whether the project is **remote development**, **staging**, or **production** cannot be established from a project reference, hostname shape, database name, or repository's local-only `juripredict-e2e-local` setting. No approved environment inventory, Supabase organization/project metadata, or deployment manifest classifying this hosted reference was available in the repository.

Therefore the environment classification is **UNKNOWN**. The owner has confirmed this is the intended project reference, but separate environment classification is still required before any operation that depends on non-production status.

## Security and method

The CA file was readable and loaded by TypeORM; both TypeORM SSL configuration checks reported `rejectUnauthorized: true`. The verification process did not set `NODE_TLS_REJECT_UNAUTHORIZED=0`, and the server confirmed `transaction_read_only=on` after `BEGIN READ ONLY`. The inspection used catalog queries only and concluded with rollback. No application data was queried and no database object or privilege was changed.

**Outcome:** MATCH. This resolves the AI.2B.1 project-reference blocker. It does not by itself establish the hosted environment's lifecycle class.
