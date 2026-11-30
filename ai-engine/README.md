# JuriPredict AI Engine

Private FastAPI service. NestJS remains the only public API and is the only intended caller. In PowerShell, prepare the tested environment with `.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt`. Run locally with `.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8010` after setting `AI_ENGINE_SERVICE_TOKEN` from a local secret. Never set this token in a `VITE_*` variable. Model weights are fetched only through an explicit, authorized cache preparation step; application startup never downloads them.

The private `POST /internal/v1/retrieve` route requires the service bearer token and combines exact cosine search, language-aware PostgreSQL lexical search, and RRF. It is restricted to a loopback PostgreSQL database whose database name ends in `_test`. It fails closed with `503 retrieval_not_ready` until the database schema contains every required provenance, applicability, extraction-review, chunk-review, and RAG-eligibility field. The current schema lacks several of those fields, so the route intentionally returns no passages. `/answers`, `/analyze`, and `/explain` still return `503 rag_pipeline_not_ready`; no answer generation is implemented. `/healthz` exposes only process health and API docs are disabled.

The retrieval integration test is opt-in. Set `AI_ENGINE_RUN_RETRIEVAL_DB_TESTS=true`, `AI_ENGINE_EMBEDDING_MODEL_REVISION=fd1525a9fd15316a2d503bf26ab031a61d056e98`, and `AI_ENGINE_EMBEDDING_CACHE_DIR` to the existing cache, then run `python -m unittest tests.test_retrieval_postgres_integration -v`. It requires `TEST_DATABASE_URL` for the isolated `juripredict_ai2b5_test` database. Test records live only in a uniquely named temporary schema and are dropped in teardown; they are synthetic technical fixtures, not legally valid sources. Never set a remote URL.

The document pipeline currently produces reviewable extraction and chunk artifacts only. It does not write to PostgreSQL, generate production embeddings, or make sources eligible for retrieval.

Run isolated unit/API tests with `.\.venv\Scripts\python.exe -m unittest discover -s tests -v`. To inspect a source PDF, provide a UTF-8 metadata JSON and an output path to `.\.venv\Scripts\python.exe -m app.ingestion.cli <original.pdf> --metadata source.json --output derived.json`. Failed PDF validation writes only a generic failure record; it does not copy the source content to logs.

See `docs/IMPLEMENTATION_AUDIT.md` for source eligibility, contract differences, environment limits, and staged implementation status.
