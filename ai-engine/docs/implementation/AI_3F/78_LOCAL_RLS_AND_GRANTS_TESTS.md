# AI.3F — Local RLS and grants test plan

**Execution status: not run.** Phase 0 approval was absent, and no local database/schema operation was authorized. Do not interpret this plan as observed RLS behavior.

## Isolation requirements before any future run

- Obtain explicit schema approval and a separate local test execution authorization.
- Create a new disposable PostgreSQL/pgvector container/database; do not use `juripredict_ai2b5_test` or AI.2B.7B's retained restore target.
- Use a no-egress/isolated network and synthetic data only. Do not mount `.env`, Supabase tokens, backup contents, Vault keys or application credentials.
- Use dedicated test roles with known local passwords; do not copy source `roles.sql` or managed Supabase roles.
- Destroy only the newly created disposable environment after collecting sanitized results, under its approved test cleanup instructions.

## Role matrix to verify

| Operation | Frontend/anon/authenticated | NestJS metadata writer | Legal reviewer operation | FastAPI retrieval role | DBA/break-glass |
|---|---|---|---|---|---|
| Read eligible passage projection | Denied direct DB; Nest API only | Allowed as needed | No direct DB | SELECT only | Audited |
| Read review/evidence details | Denied | Narrow SELECT | Only records needed for authorized review | Denied or restricted projection only | Audited |
| Insert source/chunk version | Denied | Versioned importer only | Denied direct DB | Denied | Audited |
| Insert review decision/evidence | Denied | Only through authorized Nest service | Through Nest service with dedicated permission/MFA | Denied | No ordinary approval authority |
| UPDATE/DELETE decisions/evidence | Denied | Denied | Denied; append replacement/revocation event | Denied | Break-glass with independent audit |
| Write embeddings | Denied | Dedicated embedding operation | Denied | Denied | Audited |

## Test cases

- Check table owner, role membership, schema/table/sequence grants, RLS enabled/forced state, and absence of permissive policies for public client roles.
- Confirm intended service SELECT/INSERT privileges and explicit denials for prohibited reads/writes. Test with `SET ROLE` or real distinct credentials; do not test as superuser and infer restricted role behavior.
- Verify FastAPI role can execute the needed retrieval read but cannot insert/update/delete source, decision, evidence, chunk approval or eligibility records.
- Verify NestJS runtime role lacks `BYPASSRLS` and cannot mutate historical decisions/evidence; application authorization is independently tested with authenticated reviewer/non-reviewer identities.
- Verify missing policies/privileges yield deny, not empty success; inspect effective grants.
- Test append-only decision/history and evidence FK restrictions, revocation and cross-source access.

Plain PostgreSQL does not reproduce all Supabase roles, policies, extension behavior or control-plane semantics. Local tests can demonstrate local grants/RLS only; Supabase DEVELOPMENT verification requires a later separately authorized read-only review and cannot be claimed here.
