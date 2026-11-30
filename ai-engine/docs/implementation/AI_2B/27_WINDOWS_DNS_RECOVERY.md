# AI.2B.5 — Windows DNS and connectivity diagnostics

**Date:** 2026-11-29. Diagnostics were read-only; no DNS or Windows network settings were changed.

## Configured remote endpoint

The hostname was extracted from `backend/.env` without printing the URL or credentials: direct Supabase host for project reference `mngoianmkooynrnaoawc`, port 5432, database `postgres`. Its project reference matches the configured Supabase API URL and the previously owner-approved reference. The host form is the direct database endpoint, not a pooler endpoint. Supabase Dashboard connection settings were not available through the connected tools, so the exact copied Dashboard parameters and session-pooler alternatives could not be inspected.

## DNS and TCP results

| Check | Result |
|---|---|
| A record | None returned by `Resolve-DnsName`. |
| AAAA record | Resolved to an IPv6 address. The address is intentionally omitted from this report. |
| `nslookup` | Timed out repeatedly during the earlier diagnostic. |
| Configured DNS server list | Not readable to this process (Windows CIM/DNS client access denied). |
| Direct TCP to IPv6 host, port 5432 | Failed (`TcpTestSucceeded=False`). |
| TLS | Source configuration still uses `rejectUnauthorized: true` for the remote host. TCP did not connect, so no fresh TLS handshake was possible. |

The hostname's reference matches the configured API project identity, so the evidence does not point to an obvious reference typo. DNS resolution is inconsistent across attempts and there is no IPv4 answer in this environment. The direct IPv6 TCP failure means the current path cannot reach PostgreSQL; resolver restrictions, outbound network policy, or endpoint/network reachability remain possible causes. This environment cannot distinguish them conclusively. No automatic switch to a pooler or replacement endpoint was made. Obtain the exact session-mode connection parameters from the Supabase Dashboard if the user's network is IPv4-only, then compare the reference before changing configuration.

No remote migration status, backup, or schema query was run after TCP reachability failed. The authorized DEVELOPMENT database remains unchanged by this work.
