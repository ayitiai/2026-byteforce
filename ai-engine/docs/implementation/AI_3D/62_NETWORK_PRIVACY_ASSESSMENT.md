# AI.3D — Network privacy assessment

## Expected topology

```text
Browser -- user auth --> NestJS public API
                           | private TLS/service Bearer
                           v
                     FastAPI private service
                           | read-only database identity (future, approval required)
                           v
                     PostgreSQL / pgvector
```

Only NestJS should address FastAPI. Browser code receives neither its URL nor service token. FastAPI retrieval requires the internal Bearer token and validates it with constant-time comparison; this is application authentication, not a network boundary. No public ingress should expose FastAPI, its port, or PostgreSQL.

## Repository evidence

- Backend `.env.example` defines `AI_ENGINE_BASE_URL`, `AI_ENGINE_SERVICE_TOKEN`, `AI_ENGINE_ALLOWED_HOSTS`, and `AI_ENGINE_ALLOWED_PORTS`; no secret values were read into this report.
- NestJS destination validation restricts the destination to configured hosts/ports, disallows URL-embedded credentials/query/fragment and non-loopback IP literals, requires HTTPS in production, and requires explicit non-production opt-in for loopback.
- The new retrieval client uses the same destination validator, sends only the service Bearer credential, does not follow redirects, generates a request ID, and does not log requests or responses.
- `ai-engine/README.md` documents a local Uvicorn bind to `127.0.0.1:8010`; `docs/DEPLOYMENT_REQUIREMENTS.md` requires a private network, NestJS-only access, secret-manager injection, TLS unless equivalent private network protection exists, and no prompt/text/token logging.
- Repository search found no Docker Compose, Kubernetes, Terraform, or other deployment ingress manifest from which to verify actual service exposure or firewall rules. No deployed environment was inspected.

## Assessment

| Control | Status |
|---|---|
| FastAPI application Bearer authentication | Implemented and locally tested in AI.3C. |
| NestJS outbound host/port and production HTTPS checks | Implemented in existing destination validator; reused by retrieval client. |
| Secret not in frontend configuration | Documented; source search shows backend env config, no VITE service token. Actual deployment secret injection is not verified. |
| Sensitive query/body/token logging | New retrieval code emits no logs; existing deployment docs prohibit prompt/text/token logs. Deployment logger config not independently audited here. |
| Private ingress and only-Nest reachability | Required design, **not remotely/deployment verified**; deployment artifacts absent. |
| PostgreSQL least privilege and RLS effective behavior | Existing RLS/revokes documented, but the legacy `postgres` runtime is BYPASSRLS; new AI Engine role/grants need approval and isolated effective-privilege tests. |
| TLS on deployed segment, rotation and secret manager | Documented requirement, **not verified**. |
| Personal-data minimization | Retrieval client forwards only query, jurisdiction, optional legal type/date/top_k/language; no user identity or case ID. Caller is not wired, and production query policy remains to be reviewed. |

No network service was started or contacted. Validate ingress, TLS, secret injection/rotation, database grants and logging in the authorized deployment environment before marking privacy controls verified.
