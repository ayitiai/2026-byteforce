# AI.2B.7 — Supabase DEVELOPMENT Backup & Recovery Verification

**Status: REVIEW_REQUIRED**  
**Date:** 2026-11-29  
**Project scope:** Supabase DEVELOPMENT, reference `mngoianmkooynrnaoawc` only  
**Remote actions:** none; the DEVELOPMENT database was not modified.

## Executive assessment

The project-specific backup and recovery state remains **unverified**. This environment has no connected Supabase Dashboard/API session and no Supabase CLI installation, so the plan, latest successful backup, retention, PITR status/window and project-specific eligibility could not be inspected. No backup export was found in the workspace. Accordingly, no local restore rehearsal was possible.

Supabase documents daily backups for Pro, Team and Enterprise projects, with plan-dependent retention, and PITR as an add-on for paid plans. Those general rules do not establish that this particular project has a current usable backup, or that PITR is enabled. They do not satisfy this assessment’s evidence requirement.

## Project identity

- Confirmed DEVELOPMENT project reference from AI.2B.6: `mngoianmkooynrnaoawc`.
- This assessment did not connect to any database or project; it relies on the identity confirmation recorded in [AI.2B.6 remote schema preflight](33_REMOTE_SCHEMA_PREFLIGHT.md).
- No production or staging project was accessed.
- No credentials, tokens, connection strings or private user data were collected or written here.

## Project-specific backup and PITR evidence

| Requirement | Evidence available here | Result |
|---|---|---|
| Current Supabase plan | No Dashboard or Management API access | Unknown |
| Automatic backups enabled/available | No project backup page access | Unverified |
| Latest successful backup timestamp/status | No project backup page access | Unverified; none can be claimed |
| Backup retention | Depends on plan; project plan unknown | Unknown |
| PITR available/eligible | No Dashboard eligibility/add-on details | Unverified |
| PITR enabled | No Point in Time settings access | Unknown |
| Earliest/latest recovery point | No project recovery window visible | Unknown |
| Export already available locally | Workspace scan outside `node_modules` found no candidate `.dump`, `.backup`, `.sql`, `.gz`, `.tar`, or backup-named file | None found |
| CLI/local restore tooling | `supabase`, `pg_restore`, and `pg_dump` commands are not installed | Local restore rehearsal unavailable |

The known PostgreSQL version in AI.2B.6 is 17.12. Supabase’s documentation says physical backups are enabled by default for PostgreSQL 15.8.1.079 and newer, but this version fact is not proof that a particular backup completed or is available, nor that this project’s plan/add-ons permit the desired recovery path.

### General Supabase documentation (not project evidence)

- Supabase states Pro, Team and Enterprise projects receive daily backups; documented daily retention is 7 days for Pro, 14 days for Team and up to 30 days for Enterprise. Free-tier projects are advised to make and retain their own CLI exports. The project’s actual plan and backup status remain unknown. [Database Backups](https://supabase.com/docs/guides/platform/backups)
- Supabase documents PITR as an add-on for paid plans, with a project-configured recovery period. Actual eligibility, activation, current recovery points and cost for this project are unknown. [Database Backups — PITR](https://supabase.com/docs/guides/platform/backups), [PITR usage and billing](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery)
- “Restore to a New Project” is documented as a Beta capability for paid plans with physical backups enabled. Supabase describes the restored project as independent and in the same region; the workflow displays costs before proceeding. This feature’s availability for this organization/project has not been confirmed. [Restore to a new project](https://supabase.com/docs/guides/platform/clone-project)

## Dashboard verification guide for the operator

Use an authenticated browser session directly at Supabase; do not share passwords, access tokens, database URLs or private user data. Select the project whose reference is exactly `mngoianmkooynrnaoawc` before inspecting anything.

1. Open **Database → Backups**. Record whether backups are listed, their successful status and most recent timestamp, the displayed backup type, and any retention details. Record the project reference alongside the observation. If the section is unavailable or empty, record that exact UI result; do not infer a backup from the plan alone.
2. Inspect the organization’s current plan/billing page and record the plan name only. Do not change plan or add-ons. Use the plan together with the actual backups page to determine whether automatic backups apply and the documented retention tier.
3. Open the project’s **Point in Time** settings from the database backup area. Record whether PITR is offered, enabled, and the currently displayed earliest/latest recovery points and retention period. Do not enable/disable PITR or start a restore.
4. In **Database → Backups → Restore to a New Project**, check whether the tab/workflow is available and whether a usable source backup/time point can be selected. Stop before any final action that creates a project or starts a restore. Record any plan, region, physical-backup, permission or cost restriction shown.
5. Return only non-sensitive evidence: project reference, plan name, backup status/time/retention, PITR status/window, and restrictions. A screenshot may be used only after hiding account email, tokens, URLs containing credentials, and user data. Dashboard access was unavailable to this agent; the operator must supply these observations for the assessment to advance.

Supabase’s current general documentation places daily backups under **Database → Backups** and PITR recovery dates in **Point in Time** settings. Dashboard labels can change; follow the live UI and record what it actually shows.

## Safe recovery strategy (not executed)

Preferred rehearsal path, if the Dashboard confirms eligibility: use **Restore to a New Project** from the confirmed DEVELOPMENT source and choose a newly created, isolated destination. Do not use the in-place restore option against DEVELOPMENT. This assessment did not create a destination or initiate a restore.

Before any separately authorized restore:

- Confirm the source reference is `mngoianmkooynrnaoawc` and that the chosen backup or PITR point predates the planned migration activity.
- Confirm the destination will be a distinct project reference, isolated from all application deployments, workers, webhooks and scheduled jobs. Keep its network/API access restricted to the recovery reviewers, and do not place production secrets in it.
- Have an organization user with Dashboard access sufficient to view backups, plus the permissions required by the UI to create/restore a project. The exact minimum role is organization-specific and was not verifiable here. Billing/plan information may require an organization owner or billing administrator. Use their own authenticated session; never send credentials to this repository or report.
- Review any displayed cost and source-region constraints before the separately approved action. Supabase documents that new-project restore is database-focused: Storage objects/settings, Edge Functions, Auth/API configuration, Realtime, database settings, integrations and some project settings need separate handling. Storage object contents are not database backup data.
- Supabase warns binary restore can copy enabled extensions that perform external operations (for example cron, webhooks or wrappers); those may resume after restore. Review those definitions and isolate network/integrations before connecting application services. If that risk cannot be safely bounded, do not use binary restore for rehearsal; have a DBA assess a logical isolated restore instead.

### Post-restore integrity checks

Run checks only against the new isolated destination, never against DEVELOPMENT as a restore target:

1. Verify the destination project reference differs from the source, its region is expected, and no application/deployment points to it unintentionally.
2. Confirm PostgreSQL version, schemas, extensions, tables, views, columns, constraints, indexes, roles/grants and RLS/policies match the selected recovery point. Compare the schema inventory to a fresh read-only catalog inventory.
3. Check the TypeORM `public.migrations` records and compare timestamps/names to the restored schema. A mismatch between migration records and physical objects requires investigation; do not repair by editing migration history.
4. Perform integrity checks such as primary/foreign-key validity, expected row counts for approved non-sensitive tables, and application-specific consistency checks without copying sensitive data into this report.
5. Verify Auth/Storage/Realtime and external integrations separately; the database restore alone does not prove those services or Storage object files were restored.
6. Capture the destination reference, selected recovery timestamp, non-sensitive validation outcomes and limitations. Delete the isolated destination only under a separate explicit decision after evidence is retained.

Supabase describes project restore as a full database copy, notes that some project configuration must be recreated, and recommends reviewing the restored project. The Dashboard’s final confirmation and creation/restore action are explicitly out of scope here. [Restore to a new project](https://supabase.com/docs/guides/platform/clone-project)

## Local recovery rehearsal

No legitimate backup export was present in the workspace. No synthetic backup was created. Supabase CLI, `pg_restore` and `pg_dump` are not installed, so format/provenance inspection and an isolated local PostgreSQL restore rehearsal were not possible. Docker is installed, but without a real export there is no valid input to rehearse. **Rehearsal remains pending.**

If an export is later supplied, record its trusted source/project reference, creation time, backup method and format; calculate a local checksum; inspect it without printing data or secrets; then restore only to a disposable isolated local PostgreSQL instance. Never target the remote DEVELOPMENT database. A logical dump may omit platform configuration, Storage object bytes, or role passwords, so a successful local SQL restore alone does not establish a complete Supabase project recovery.

## Remaining risks and decision

- No project-specific proof of a successful, available backup or its timestamp/retention.
- Project plan, PITR eligibility/status, recovery retention and current recovery window are unknown.
- No isolated destination has been restored and validated; the documented clone workflow is Beta and may have plan/physical-backup restrictions.
- No local backup was found and recovery rehearsal is pending.
- The new-project restore may require cost, organization permissions, same-region capacity and manual reconfiguration; external-operation extensions and Storage object contents need separate attention.

**Status: REVIEW_REQUIRED** — critical Dashboard evidence is missing. Once the operator supplies the non-sensitive observations listed above, a human can decide whether the recovery strategy is adequate. If no usable backup or safe isolated restore path can be confirmed, treat the migration plan as blocked until recovery readiness is established.

**Migration authorization: NOT AUTHORIZED.** AI.2B.7 assesses backup/recovery only; it does not approve or execute any TypeORM migration.

**Database unchanged:** no remote connection or query was made in this phase. No backup, restore, project creation, setting change, DDL, DML, extension installation, migration run/revert or TypeORM synchronization was performed.
