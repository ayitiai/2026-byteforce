# AI.3D — Architecture integration map

## Dependency map

```text
Frontend
  -> NestJS public API
       -> Authentication / authorization guards (NestJS)
       -> Public request DTO validation
       -> [NEW, implemented but not wired] RetrievalIntegrationService
            -> [NEW] InternalRetrievalClient
                 -> POST /internal/v1/retrieve (Bearer service token; private FastAPI)
            -> [NEW] RetrievalEligibilityService
                 -> [interface only] authoritative version/chunk/embedding metadata lookup
       -> Public citation validation / display metadata (existing for answer citations)
       -> PostgreSQL via TypeORM (existing legacy entities)

FastAPI private retrieval endpoint
  -> strict Pydantic request/authentication
  -> embedding + vector/lexical retrieval + fusion
  -> read-only asyncpg repository restricted to loopback *_test database today
  -> candidate identifiers and passage provenance
```

The new NestJS retrieval classes are deliberately not registered in `PublicApiModule`, not exposed by a controller, and not connected to a database lookup. They can be tested as components without activating public retrieval or treating candidates as eligible.

## Component status

| Component | Status | Evidence / missing piece |
|---|---|---|
| NestJS public authentication/authorization | Implemented | Existing guards protect answer/analyze/explain public routes. No new route was added. |
| Legacy legal source persistence | Implemented, incomplete for v1 | `LegalSource` stores mutable title/type/jurisdiction/version, basic verification and effect dates. |
| Versioned v1 metadata persistence | Designed, not implemented | Current entities have no full provenance, decision/evidence, OCR, chunk review or eligibility records. |
| Strict retrieval request client | Implemented, locally tested, not wired | New `InternalRetrievalClient`; validates request, destination, auth, timeout, response version and shape. |
| Candidate eligibility revalidation | Implemented as pure service, locally tested, no database adapter | New service requires an explicit source/version/chunk/embedding snapshot lookup. The existing schema cannot supply it. |
| FastAPI retrieval route | Implemented, locally tested | Service Bearer auth and Pydantic contracts; SQL schema preflight fails closed on current schema. |
| Hybrid PostgreSQL retrieval | Implemented behind schema gate | asyncpg repository is read-only and loopback `*_test` only; no current legal metadata schema is available to satisfy it. |
| Retrieval provenance | Contract present, production data unavailable | FastAPI response carries IDs, source hash/version, legal status and embedding model/revision; NestJS now checks them against its lookup interface. |
| Citation validation | Existing for generation citations | Nest reloads source/chunk and replaces engine display fields, but uses legacy fields. New retrieval candidates receive stricter v1 revalidation before they can be returned by the internal integration service. |
| Private deployed network | Not verified | Repository has local bind and deployment requirements, but no deployment topology/ingress artifact or deployed environment was inspected. |

## Missing operational pieces

1. Schema approval and additive migration (not part of this work), then version-aware TypeORM entities and append-only metadata/review persistence.
2. A trusted TypeORM lookup implementation for `RetrievalEligibilityLookup`, registered only in a private server-side module.
3. A deliberately authorized internal call site and product policy before any public retrieval or answer flow is connected.
4. A compatible AI Engine read-only identity and matching RLS/grant verification if FastAPI continues querying PostgreSQL directly.
5. Isolated PostgreSQL tests and a local FastAPI process integration using the reviewed schema; then deployment-specific ingress/TLS/secret verification.

No database connection, migration, legal source operation, endpoint activation, or frontend modification occurred.
