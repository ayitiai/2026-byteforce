"""Live check of legal version selection through the private engine (/internal/v1/answers).

Each question states which version of the law it needs; the script records the
cited articles and their source, the warnings and the timings. Answers are
generated without the cache. The service token is read from .env.demo and never printed.

Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/legal_versions_check.py .env.demo out.json
"""

import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

CASES = [
    ("pm-current", "Qui choisit le Premier ministre selon la Constitution ?", "2012 text of article 137"),
    ("president-current", "Quelles sont les conditions pour être élu Président de la République ?", "2012 text of article 135"),
    ("pm-original-1987", "Que prévoyait la version originale de 1987 de la Constitution sur le choix du Premier ministre ?", "1987 text of article 137"),
    ("vacancy-current", "Qui exerce le pouvoir exécutif en cas de vacance de la présidence selon la Constitution ?", "2012 text of article 149"),
    ("penal-current", "Quelle est la peine actuellement applicable pour le vol ?", "abstention: applicable penal law not indexed"),
    ("penal-future", "Quelle peine le nouveau Code pénal prévoit-il pour le vol ?", "2020 text with future-version warning"),
]


def main() -> None:
    env = dict(line.split("=", 1) for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
               if "=" in line and not line.startswith("#"))
    token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
    headers = {"authorization": f"Bearer {token}", "content-type": "application/json"}
    patch = urllib.request.Request("http://127.0.0.1:8000/internal/v1/admin/rag/settings", method="PATCH", headers=headers,
                                   data=json.dumps({"top_k": 4}).encode())
    urllib.request.urlopen(patch, timeout=60).read()  # same value: clears the answer cache
    results = []
    for case_id, question, expected in CASES:
        body = json.dumps({"question": question, "jurisdictions": ["HT"], "language": "fr",
                           "corpora": ["GLOBAL_MULTI_CORPUS_RAG"]}).encode("utf-8")
        request = urllib.request.Request("http://127.0.0.1:8000/internal/v1/answers", data=body, method="POST", headers=headers)
        started = time.perf_counter()
        with urllib.request.urlopen(request, timeout=900) as response:
            output = json.loads(response.read())
        ids = [c["source_id"] for c in output.get("citations", [])]
        cited = []
        if ids:
            sql = ("SELECT s.source_key || ' | art. ' || coalesce(c.article_number, '?') FROM demo.chunk c JOIN demo.source s "
                   "ON s.id = c.source_id WHERE c.id::text IN (" + ",".join(f"'{i}'" for i in ids) + ")")
            cited = subprocess.run(["docker", "exec", "juripredict-demo-pg", "psql", "-U", "postgres", "-d",
                                    "juripredict_demo_test", "-At", "-c", sql], capture_output=True, text=True,
                                   encoding="utf-8").stdout.split("\n")
        results.append({"id": case_id, "question": question, "expected": expected,
                        "seconds": round(time.perf_counter() - started, 1), "status": output.get("status"),
                        "code": output.get("code"), "cited": [c for c in cited if c],
                        "warnings": [w["type"] for w in output.get("warnings", [])], "answer": output.get("answer")})
        print(json.dumps({k: results[-1][k] for k in ("id", "seconds", "code", "cited", "warnings")}, ensure_ascii=False), flush=True)
        Path(sys.argv[2]).write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
