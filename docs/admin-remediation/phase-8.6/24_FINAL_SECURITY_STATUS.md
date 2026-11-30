# Phase 8.6.7 - Final security status

## Supabase token verification

`AuthService.validateToken` calls Supabase `auth.getUser(token)` and `auth.getClaims(token)`, rejects errors/missing user/claims and subject mismatch, and only trusts the `aal` claim returned by verified claims. The frontend obtains the Supabase access token and sends it as a Bearer token via the shared admin request client. No real Supabase provider was available for end-to-end proof.

The isolated admin database E2E overrides `AuthService` with fixture identities. That suite proves Nest guard behavior and database persistence, not JWT signature verification against a live Supabase project, claim configuration, factor enrollment, or token refresh.

## Guard coverage

`AdminController` applies `AuthGuard`, `RolesGuard`, and `PermissionsGuard` at class scope. The routes for users list/detail and audit logs additionally apply `MfaGuard` and `@RequireAal2()`, with admin role and the corresponding `users:read` or `security:read` permission. Lower-risk metrics, activity, corpora, and legal-source reads still require authentication, an allowed role, and permission, but do not require AAL2.

`MfaGuard` returns true when no handler/class metadata requires AAL2, and denies missing/non-AAL2 request users when the marker exists. This is intentional per-route MFA behavior; it does not replace the class-level guards. Tests cover unauthenticated/invalid token, standard role, missing permission, AAL1 denial for protected user reads, AAL1 allowed on lower-risk reads, AAL2 success, and absence of a role mutation route. These tests use mocked AuthService identities.

Frontend admin navigation and global MFA configuration are UI access layers, not substitutes for server authorization. Browser E2E did not reach the server for the failing admin API scenarios because no Supabase browser session existed.

## RLS, database privilege, and sensitive data

RLS is enabled and public client-role table privileges are revoked for 11 tables, with no permissive policies. Local tests reject all four table operations as `anon` and `authenticated`. The test connection itself was superuser/owner with `BYPASSRLS`; no non-owner application DB role test was performed. Remote grants, DB role, schema, and Supabase configuration are NON VERIFIED.

The users read endpoint returns a safe projection, not password data. Status is persisted (`active`, `invited`, `suspended`); `lastActive` and names can be null if absent from records. Admin read operations write audit records. No user role mutation endpoint exists, which prevents self-service role escalation through this API.

## Security conclusions and required release checks

- No observed removal of common Auth/RBAC/permission guards from the AdminController.
- MFA is scoped to endpoints marked AAL2; not every admin read requires MFA.
- RLS client-denial evidence is local only and does not validate production access controls.
- Supabase MFA enrollment/challenge and real verified claims are untested.
- Verify secrets only in a managed secret store; use a non-superuser backend DB role with minimal grants and test it against isolated staging.
- Review every new mutation for role/permission, AAL requirement, audit event, input validation, and persistence tests before implementation.

No secrets are included in this report. No remote configuration or data was accessed or modified.
