"""Pre-commit verification of the legal-version, cache and Creole behaviour (real answers).

Calls the private engine directly (/internal/v1/answers) with the current
configuration. Records, for each case: cited articles and their source (1987 text
or derived 2011 amendment), warnings, answer text and timing. The cache isolation
case uses two opaque user scopes. The service token is read from .env.demo and
never printed.

Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/pre_event_verification.py .env.demo out.json
"""

import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

USER_A = "a" * 64
USER_B = "b" * 64
CASES = [
    # (id, question, language, cache_scope)
    ("art135-global", "Quelles sont les conditions pour être élu Président de la République ?", "fr", USER_A),
    ("art135-explicit", "Que dit l'article 135 de la Constitution ?", "fr", USER_A),
    ("art137", "Qui choisit le Premier ministre selon la Constitution ?", "fr", USER_A),
    ("cache-user-a-first", "Quelle ville est la capitale de la République d'Haïti ?", "fr", USER_A),
    ("cache-user-a-repeat", "Quelle ville est la capitale de la République d'Haïti ?", "fr", USER_A),
    ("cache-user-b", "Quelle ville est la capitale de la République d'Haïti ?", "fr", USER_B),
    ("creole-no-openai-credit", "Ki laj yon moun dwe genyen pou li ka vin Prezidan Repiblik la ?", "ht", USER_A),
]


def main() -> None:
    env = dict(line.split("=", 1) for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
               if "=" in line and not line.startswith("#"))
    token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
    headers = {"authorization": f"Bearer {token}", "content-type": "application/json"}
    base = "http://127.0.0.1:8000/internal/v1"
    settings = json.loads(urllib.request.urlopen(urllib.request.Request(f"{base}/admin/rag/settings", headers=headers), timeout=60).read())
    urllib.request.urlopen(urllib.request.Request(f"{base}/admin/rag/settings", method="PATCH", headers=headers,
                                                  data=json.dumps({"top_k": settings["top_k"]}).encode()), timeout=60).read()
    results = {"settings": settings, "cases": []}
    for case_id, question, language, scope in CASES:
        body = json.dumps({"question": question, "jurisdictions": ["HT"], "language": language,
                           "corpora": ["GLOBAL_MULTI_CORPUS_RAG"], "cache_scope": scope}).encode("utf-8")
        started = time.perf_counter()
        with urllib.request.urlopen(urllib.request.Request(f"{base}/answers", data=body, method="POST", headers=headers),
                                    timeout=900) as response:
            output = json.loads(response.read())
        ids = [c["source_id"] for c in output.get("citations", [])]
        cited = []
        if ids:
            sql = ("SELECT s.source_key || ' | art. ' || coalesce(c.article_number, '?') FROM demo.chunk c JOIN demo.source s "
                   "ON s.id = c.source_id WHERE c.id::text IN (" + ",".join(f"'{i}'" for i in ids) + ")")
            cited = [line for line in subprocess.run(
                ["docker", "exec", "juripredict-demo-pg", "psql", "-U", "postgres", "-d", "juripredict_demo_test", "-At", "-c", sql],
                capture_output=True, text=True, encoding="utf-8").stdout.split("\n") if line]
        results["cases"].append({
            "id": case_id, "question": question, "language": language, "user": "A" if scope == USER_A else "B",
            "seconds": round(time.perf_counter() - started, 2), "status": output.get("status"), "code": output.get("code"),
            "cited": cited, "warnings": [w["type"] for w in output.get("warnings", [])],
            "cache_message": next((w["message"] for w in output.get("warnings", []) if w["type"] == "cached_answer"), None),
            "answer": output.get("answer"),
        })
        print(json.dumps({k: results["cases"][-1][k] for k in ("id", "user", "seconds", "cited", "warnings")}, ensure_ascii=False), flush=True)
        Path(sys.argv[2]).write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
