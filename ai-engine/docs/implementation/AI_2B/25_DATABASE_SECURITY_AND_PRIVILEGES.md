# AI.2B.4 — Database security and privileges

The vector migration enables RLS and revokes all table privileges from `PUBLIC`, `anon`, and `authenticated`. It creates no permissive policy and makes no role or broad privilege changes. The data remains in `public`, which is commonly API-exposed on Supabase; API-exposed schema settings were not freshly readable because the database was unreachable. Do not alter that setting automatically. Confirm exposure and verify RLS plus effective privileges before deployment.

The prior read-only inspection identified the current connection role as `postgres` with `BYPASSRLS` (and other elevated attributes). NestJS currently depends on a trusted backend connection; this role must not be treated as a least-privilege permanent AI Engine identity. The AI Engine currently has no direct DB adapter/credential. This phase did not create roles, grant broad permissions, disable RLS, add policies, or change bypass attributes.

An explicit application runtime access design is still needed. No role or policy change was included because the authorization covers schema modifications only. Continue enforcing application authorization in NestJS; embeddings remain sensitive derived data. Validate the exact runtime identity and denial behavior in an isolated PostgreSQL test environment before granting access.
