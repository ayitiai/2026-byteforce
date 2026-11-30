# Legal data retention and telemetry policy

This is an operational policy proposal for deployment owners; the application does not yet implement automated expiration or legal holds. Do not delete existing records based on this document.

| Data | Default retention target | Access and deletion |
| --- | --- | --- |
| Legal cases and revisions | Until user deletion/request or documented legal obligation; review inactive records every 12 months | Owner-scoped API access; delete through an audited workflow and cascade only where explicitly modeled |
| Analyses and action steps | Same lifecycle as the owning case; retain only while needed for the user’s case | Owner-scoped access; remove with case according to approved deletion workflow |
| Conversations | No persistent backend conversation store currently exists | If introduced, define TTL and user deletion before launch; browser storage is device-local and not a server backup |
| Attachments | Upload service is not implemented | Do not accept/store until private object storage, ownership checks, scanning, expiry and deletion are designed |
| Application logs | Proposed 30 days, then delete, unless a shorter incident window applies | Restricted operations access; metadata only, no narratives, request/response bodies, credentials or authorization headers |
| Telemetry | Off by default; if approved, proposed 30 days | Provider access and deletion controls must be verified; collect metrics/correlation IDs only |
| Backups | Proposed 35-day rolling encrypted retention, with documented restore tests | Restricted database operators; deletion from backups follows expiry, with restoration controls preventing deleted records from re-entering live service |

Before adopting targets, the data controller must confirm jurisdictional obligations, user notice, legal holds, processor agreements, residency, access audit and deletion SLAs. The project contains no app-layer encryption-at-rest implementation. Transit TLS is configured for remote PostgreSQL; encryption at rest, backup encryption, key custody/rotation and restoration guarantees depend on the actual hosting provider and were not verified here.

## Implementation status (2026-11-24)

The retention intervals above are proposed targets only. Source review found no scheduled cleanup, TTL/expiry job, retention API setting, or attachment/conversation persistence service. User deletion is an explicit account operation, not a retention scheduler. The administration retention screen uses demo data and does not apply policy. No existing records were deleted. Hosting-side log, telemetry, object storage and backup retention settings remain unverified because no staging provider account is available.
