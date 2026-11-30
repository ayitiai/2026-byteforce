# AI.3C — Test environment diagnosis

## `asyncpg` startup failure

`asyncpg==0.31.0` is declared in `ai-engine/requirements.txt`; `requirements-test.txt` includes that file, and `requirements-lock.txt` also pins it. The dependency is declared in the correct runtime dependency file because `app/retrieval/service.py` imports it at module import time.

The failure came from selecting the machine-wide Python (`C:\Users\jdesul26\AppData\Local\Programs\Python\Python313\python.exe`), where `importlib.util.find_spec('asyncpg')` returned no module. The project environment `ai-engine\.venv\Scripts\python.exe` is Python 3.13.17 and contains `asyncpg`. It is the environment documented by `ai-engine/README.md` and the intended project environment. No dependency was installed.

## Database requirement

`tests.test_internal_api` uses `httpx.ASGITransport` and synthetic settings; it does not need PostgreSQL. It passed from `.venv`. The retrieval PostgreSQL suite is guarded by `AI_ENGINE_RUN_RETRIEVAL_DB_TESTS=true`, a pinned cached model, and the exact loopback `juripredict_ai2b5_test` database. It was not opted into or run. Therefore this phase does not establish whether a local PostgreSQL instance is available; no remote or local database connection was attempted.

## Commands

From `ai-engine/`, use the existing project environment:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m unittest tests.test_internal_api -v
```

If recreating the project environment later, the exact documented dependency command is:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
```

It was not run. The previous `python -m unittest` command using global Python could run dependency-light suites, but could not import `test_internal_api` because that interpreter lacked `asyncpg`.

## Results

- Project venv full discovery after the added cases: **50 tests run, 46 passed, 4 skipped**, no failures. Skips: opt-in real-model test and three opt-in PostgreSQL integration tests. This includes all 9 private API cases.
- Separate dependency-light global Python selection: **21 passed** across legal metadata, fusion, and embedding eligibility suites.
- Backend focused Jest suites after the added cases: **5 suites, 38 tests passed** across legal metadata, HTTP client, client factory/destination, and public API service.

All fixtures used for this phase are technical/synthetic and do not represent legal sources or approvals.
