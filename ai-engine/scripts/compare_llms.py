"""Compares installed LLMs with the "answers" benchmark through the private admin API.

For each model: activate it (PATCH settings), run the answers benchmark, wait for
the result. The originally active model is restored at the end, even on error.
Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/compare_llms.py .env.demo out.json qwen2.5:3b qwen2.5:1.5b ...
The service token is read from .env.demo and never printed.
"""

import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8000/internal/v1/admin/rag"


def main() -> None:
    env = dict(line.split("=", 1) for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
               if "=" in line and not line.startswith("#"))
    token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
    out_path, models = Path(sys.argv[2]), sys.argv[3:]

    def call(method: str, path: str, body: dict | None = None) -> dict:
        request = urllib.request.Request(
            f"{BASE}/{path}", method=method, data=json.dumps(body).encode() if body is not None else None,
            headers={"authorization": f"Bearer {token}", "content-type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read())

    original = call("GET", "settings")["llm_model"]
    results = []
    try:
        for model in models:
            call("PATCH", "settings", {"llm_model": model})
            job = call("POST", "evaluations", {"name": f"Comparaison {model}", "kind": "answers"})
            print(f"{model}: started {job['id']}", flush=True)
            while True:
                time.sleep(15)
                current = next(j for j in call("GET", "evaluations")["items"] if j["id"] == job["id"])
                if current["status"] != "running":
                    break
                print(f"  {model}: {current['progress']['done']}/{current['progress']['total']}", flush=True)
            # Let the machine settle before the next model (memory is freed on switch).
            time.sleep(10)
            results.append({"model": model, "status": current["status"], "metrics": current["metrics"],
                            "cases": current["cases"], "error": current["error"],
                            "started_at": current["started_at"], "finished_at": current["finished_at"]})
            print(f"{model}: {current['status']} {current['metrics']}", flush=True)
            out_path.write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    finally:
        # The engine can be briefly busy after a heavy run: retry the restore.
        for attempt in range(1, 7):
            try:
                call("PATCH", "settings", {"llm_model": original})
                print(f"restored active model: {original}", flush=True)
                break
            except (urllib.error.URLError, TimeoutError) as exc:
                print(f"restore attempt {attempt} failed: {exc}", flush=True)
                time.sleep(20)
        else:
            print(f"WARNING: active model NOT restored; set it back to {original} in Configuration IA", flush=True)


if __name__ == "__main__":
    main()
