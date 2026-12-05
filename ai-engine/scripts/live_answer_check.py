"""Real answers (retrieval + generation) for selected gold-set questions.

Calls the private engine (/internal/v1/answers) without the cache and records,
per question: total time, engine stage timings, cited articles (looked up in the
demo database), whether the cited passages satisfy the gold targets, the
warnings and the answer text. The service token is read from .env.demo and
never printed.

Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/live_answer_check.py .env.demo OUT.json ID [ID ...]
"""

import json
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

GOLD = Path(__file__).resolve().parents[1] / "data/evaluations/retrieval_gold_v1.json"


def main() -> None:
    env = dict(l.split("=", 1) for l in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines() if "=" in l and not l.startswith("#"))
    headers = {"authorization": "Bearer " + env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"'), "content-type": "application/json"}
    cases = {c["id"]: c for c in json.loads(GOLD.read_text(encoding="utf-8"))["cases"]}
    base = "http://127.0.0.1:8000/internal/v1"
    urllib.request.urlopen(urllib.request.Request(f"{base}/admin/rag/settings", method="PATCH", headers=headers,
                                                  data=json.dumps({"top_k": 4}).encode()), timeout=60).read()  # clears the cache
    results = []
    for case_id in sys.argv[3:]:
        case = cases[case_id]
        body = json.dumps({"question": case["question"], "jurisdictions": ["HT"], "language": case["language"],
                           "corpora": ["GLOBAL_MULTI_CORPUS_RAG"]}).encode("utf-8")
        started = time.perf_counter()
        output = json.loads(urllib.request.urlopen(urllib.request.Request(f"{base}/answers", data=body, method="POST",
                                                                          headers=headers), timeout=900).read())
        ids = [c["source_id"] for c in output.get("citations", [])]
        cited = []
        if ids:
            sql = ("SELECT s.corpus_id || '|' || coalesce(c.article_number, '') || '|' || replace(left(c.text_normalized, 400), E'\\n', ' ') "
                   "FROM demo.chunk c JOIN demo.source s ON s.id = c.source_id WHERE c.id::text IN (" + ",".join(f"'{i}'" for i in ids) + ")")
            rows = subprocess.run(["docker", "exec", "juripredict-demo-pg", "psql", "-U", "postgres", "-d", "juripredict_demo_test", "-At", "-c", sql],
                                  capture_output=True, text=True, encoding="utf-8").stdout.splitlines()
            cited = [dict(zip(("corpus_id", "article_number", "content"), r.split("|", 2))) for r in rows if r]
        covered = [t["facet"] for t in case["targets"] if any(
            p["corpus_id"] == t["corpus"] and (p["article_number"] in t.get("articles", []) or
                                               (t.get("pattern") and re.search(t["pattern"], p["content"], re.I)))
            for p in cited)]
        results.append({"id": case_id, "language": case["language"], "seconds": round(time.perf_counter() - started, 1),
                        "code": output.get("code"), "cited": [f"{p['corpus_id'][:5]}:{p['article_number'] or '?'}" for p in cited],
                        "targets_covered": f"{len(covered)}/{len(case['targets'])}",
                        "warnings": [w["type"] for w in output.get("warnings", [])], "answer": output.get("answer", "")})
        print(json.dumps({k: results[-1][k] for k in ("id", "seconds", "cited", "targets_covered", "warnings")}, ensure_ascii=False), flush=True)
        Path(sys.argv[2]).write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
