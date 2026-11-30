# AI.3E — RLS and security review

## Existing controls

Inspected migration classes enable RLS and revoke client-role privileges on legal source, chunk, embedding, analysis, user/case and audit tables. The backend-only migration removes `PUBLIC`, anon and authenticated grants for its table list and has no permissive policy; its `down` refuses to disable RLS. Embeddings likewise enable RLS and revoke `PUBLIC`, anon and authenticated. This is a source review, not a live effective-privilege check.

The project’s AI.2B reports identify the TypeORM `postgres` connection role as `BYPASSRLS`. Therefore RLS does not constrain that identity. Do not grant it eligibility write access merely because RLS is enabled. There is no dedicated AI Engine production DB role or verified runtime grant set in this phase.

## Proposed table access matrix

| Table | Browser / Supabase anon+authenticated | NestJS application | Human reviewer (through NestJS) | FastAPI retrieval service | DBA/break-glass |
|---|---|---|---|---|---|
| `legal_source` version row | No direct grants; reads through authorized NestJS API only | Read; version import/write only through separately approved service workflow | No direct SQL; request/version decisions through authorized Nest service | Read-only fields needed for retrieval, if direct DB retrieval remains approved | Schema/repair only with ticket and separate audit |
| `legal_source_review_decision` | No | Read; insert only through protected workflow, no update/delete | Approve/reject/revoke by permission + MFA after human policy approval; never by client body fields | No access to reviewer write path; ideally read only a reviewed eligibility projection, not authoring tables | Break-glass; immutable log, no ordinary edit |
| `legal_source_review_evidence` | No | Read/insert under decision transaction; no update/delete | Attach references only to decisions they are authorized to make | No access unless retrieval join requires exact hash evidence; prefer a restricted projection | Audited break-glass |
| `legal_source_version_relationship` | No | Read; insert via reviewed workflow only | Legal relationship/effect approval via source decision | Read-only relationship/current-status projection if needed | Audited break-glass |
| `legal_source_chunk` | No direct writes/reads; NestJS mediates | Read; append new chunks only in version-aware importer | Technical chunk review via authorized operation | Read-only eligible passage fields | Audited break-glass |
| `legal_chunk_embeddings` | No | Read/write only by authorized embedding service/repository; exact FK/config constraints | No legal approval authority from embedding access | Read-only vector search; no DML | Audited break-glass |

Use no client-facing RLS policies for legal metadata. NestJS is the authorization boundary; browser users must not directly write or read reviewer evidence. If FastAPI continues direct SQL retrieval, give it a separate credential with only `SELECT` on the minimum eligible data/projection and no review/evidence mutation privileges. Do not grant it service-role or owner access. Prefer a database view exposing only eligible passage/version fields if RLS/grants can enforce the intended boundary and query plan; verify its security-invoker/definer behavior on the actual PostgreSQL version.

## Reviewer authorization

Existing admin endpoints expose `legal:read`; no legal approval/revocation write endpoint or `legal:approve` permission was found. Existing roles include `legal_expert`, but that role alone does not evidence a signed-off review process. Propose dedicated trusted permission claims, MFA/AAL2, actor from verified auth principal, and a two-person/legal governance rule if required. `admin`, `ai_engineer`, database role, importer, and FastAPI must not implicitly approve legal metadata.

## Minimum privileges and audit

- **NestJS runtime:** avoid `BYPASSRLS`; required SELECT on approved source/chunk/embedding tables and INSERT on decision/evidence tables only through controlled services. No UPDATE/DELETE on append-only decisions/evidence. Grant sequences/owned objects narrowly.
- **FastAPI:** SELECT-only on retrieval data or approved projection; no access to approval insert/update/delete; no broad schema or role privileges.
- **Reviewer:** no database credentials; authenticated NestJS operation checks role, specific permission, MFA and source assignment, then records immutable actor ID/evidence.
- **Frontend roles:** no grants on these tables; use public NestJS routes only, and no write route is included in this phase.
- **Break-glass/DBA:** separate controlled identity, scoped incident/change ticket and audit trail. This identity cannot create a valid legal decision on its own.

RLS policies, role names/grants, table owner, schema exposure, JWT-to-DB identity, FastAPI DB credentials, and actual privilege results require security/DB-owner approval and isolated live verification. None is claimed verified here.
