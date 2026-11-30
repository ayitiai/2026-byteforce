# AI.2B.4 — Real E5 and PostgreSQL integration

> Historical AI.2B.4 status. Superseded by [AI.2B.5 real E5 results](30_REAL_E5_VECTOR_PERSISTENCE.md).

At the AI.2B.4 checkpoint, no real E5 vector had been persisted and no real PostgreSQL integration suite had run.

The existing AI Engine test `tests/test_real_embedding_integration.py` is opt-in and validates locally cached model output, but it does not connect to PostgreSQL. The vector store module still contains a protocol/model contract rather than a Python PostgreSQL adapter. A real PostgreSQL e2e suite was added at `backend/test/vector-storage.database.e2e-spec.ts`; it uses deterministic synthetic vectors and covers schema, storage, retrieval, constraints, similarity, and a second connection. It has not run because the guarded local test database URL is not configured.

The required pinned model revision is `fd1525a9fd15316a2d503bf26ab031a61d056e98`. This turn did not load or re-download it. The fresh TypeORM status attempt could not resolve the configured DB hostname (`ENOTFOUND`), so it was impossible to install pgvector, create a non-legal source fixture, persist actual E5 output, or read it from an independent connection. The added e2e suite does cover cosine ordering and duplicate behavior with synthetic vectors once run on the isolated loopback database.

Before acceptance, run the added real PostgreSQL suite on the isolated loopback database and add a real-model bridge that persists the locally cached pinned E5 output through a database connection, then reads it through a separate connection. Fixtures must be synthetic non-legal technical text. No result in this report should be read as evidence of database persistence.
