"""A/B test of answer settings with the "answers" benchmark through the private admin API.

Each variant is a JSON object of settings (engine names), applied before its run.
The original settings are restored at the end, even on error.
Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/compare_settings.py .env.demo out.json \
      '{"citation_grounding": false}' '{"citation_grounding": true}'
The service token is read from .env.demo and never printed.
"""

import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8000/internal/v1/admin/rag"
RESTORABLE = ("llm_model", "temperature", "top_k", "passage_chars", "first_passage_chars", "citation_grounding",
              "answer_words")


def main() -> None:
    env = dict(line.split("=", 1) for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
               if "=" in line and not line.startswith("#"))
    token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
    out_path, variants = Path(sys.argv[2]), [json.loads(arg) for arg in sys.argv[3:]]

    def call(method: str, path: str, body: dict | None = None) -> dict:
        request = urllib.request.Request(
            f"{BASE}/{path}", method=method, data=json.dumps(body).encode() if body is not None else None,
            headers={"authorization": f"Bearer {token}", "content-type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read())

    original = {key: value for key, value in call("GET", "settings").items() if key in RESTORABLE}
    results = []
    try:
        for variant in variants:
            settings = call("PATCH", "settings", variant)
            job = call("POST", "evaluations", {"name": f"Variante {json.dumps(variant)}"[:100], "kind": "answers"})
            print(f"{variant}: started {job['id']}", flush=True)
            while True:
                time.sleep(15)
                current = next(j for j in call("GET", "evaluations")["items"] if j["id"] == job["id"])
                if current["status"] != "running":
                    break
            results.append({"variant": variant, "settings": settings, "status": current["status"],
                            "metrics": current["metrics"], "cases": current["cases"]})
            print(f"{variant}: {current['status']} {current['metrics']}", flush=True)
            out_path.write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    finally:
        for attempt in range(1, 7):
            try:
                call("PATCH", "settings", original)
                print(f"restored settings: {original}", flush=True)
                break
            except (urllib.error.URLError, TimeoutError) as exc:
                print(f"restore attempt {attempt} failed: {exc}", flush=True)
                time.sleep(20)
        else:
            print(f"WARNING: settings NOT restored; set them back to {original} in Configuration IA", flush=True)


if __name__ == "__main__":
    main()
