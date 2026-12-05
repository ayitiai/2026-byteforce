"""Live check of the temporal penal-law guardrail (Q011-Q014 of the phase 1-5
preparation dataset, read only) and of questions that must stay answerable.

Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/temporal_guardrail_check.py .env.demo out.json
The service token is read from .env.demo and never printed.
"""

import json
import sys
import time
import urllib.request
from pathlib import Path

DATASET = Path("JuriPredict_RAG_Preparation_Phases_1_5/06_RAG_EVALUATION_DATASET.jsonl")
EXTRA = [
    ("2020-content", "Que prévoit le décret de 2020 sur le vol ?", "fr", "answered with the not-in-force framing"),
    ("demo-penal", "Peut-on être puni pour un crime qui n'est pas défini par la loi ?", "fr", "answered (art. 3, framing)"),
    ("art135", "Quelles sont les conditions pour être élu Président de la République ?", "fr", "answered (art. 135)"),
    ("art137", "Qui choisit le Premier ministre selon la Constitution ?", "fr", "answered (art. 137, 1987 text flagged)"),
]


def main() -> None:
    env = dict(l.split("=", 1) for l in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines() if "=" in l and not l.startswith("#"))
    headers = {"authorization": "Bearer " + env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"'), "content-type": "application/json"}
    rows = [json.loads(l) for l in DATASET.read_text(encoding="utf-8").splitlines() if l.strip()]
    cases = [(r["question_id"], r["question"], r["requested_answer_language"], "abstain") for r in rows
             if r["question_id"] in ("Q011", "Q012", "Q013", "Q014")] + EXTRA
    base = "http://127.0.0.1:8000/internal/v1"
    urllib.request.urlopen(urllib.request.Request(f"{base}/admin/rag/settings", method="PATCH", headers=headers,
                                                  data=json.dumps({"top_k": 4}).encode()), timeout=60).read()  # clears the cache
    results = []
    for case_id, question, language, expected in cases:
        body = json.dumps({"question": question, "jurisdictions": ["HT"], "language": language,
                           "corpora": ["GLOBAL_MULTI_CORPUS_RAG"]}).encode("utf-8")
        started = time.perf_counter()
        output = json.loads(urllib.request.urlopen(urllib.request.Request(f"{base}/answers", data=body, method="POST",
                                                                          headers=headers), timeout=900).read())
        results.append({"id": case_id, "expected": expected, "seconds": round(time.perf_counter() - started, 2),
                        "code": output.get("code"), "citations": len(output.get("citations", [])),
                        "warnings": [w["type"] for w in output.get("warnings", [])],
                        "limitation": (output.get("limitations") or [""])[0], "answer": output.get("answer", "")})
        print(json.dumps({k: results[-1][k] for k in ("id", "expected", "seconds", "code", "warnings")}, ensure_ascii=False), flush=True)
        Path(sys.argv[2]).write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
