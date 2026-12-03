"""Times a streamed answer from the private engine: start, stages, first and last
token, completion. The service token is read from .env.demo and never printed.

Usage (repository root):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/measure_stream.py .env.demo "Question ?" fr [out.json]
"""

import json
import sys
import time
import urllib.request
from pathlib import Path


def main() -> None:
    env = dict(line.split("=", 1) for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
               if "=" in line and not line.startswith("#"))
    token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
    question, language = sys.argv[2], sys.argv[3]
    body = json.dumps({"question": question, "jurisdictions": ["HT"], "language": language,
                       "corpora": ["GLOBAL_MULTI_CORPUS_RAG"]}).encode("utf-8")
    request = urllib.request.Request("http://127.0.0.1:8000/internal/v1/answers/stream", data=body, method="POST",
                                     headers={"content-type": "application/json", "authorization": f"Bearer {token}"})
    started = time.perf_counter()
    marks: dict[str, float] = {}
    tokens, text, final, heartbeats = 0, "", None, 0
    with urllib.request.urlopen(request, timeout=600) as response:
        event = None
        for raw in response:
            line = raw.decode("utf-8").rstrip("\n")
            now = round(time.perf_counter() - started, 2)
            if line.startswith(":"):
                heartbeats += 1
            elif line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: ") and event:
                data = json.loads(line[6:])
                if event == "stage":
                    marks.setdefault(f"stage:{data['stage']}", now)
                elif event == "token":
                    tokens += 1
                    text += data["text"]
                    marks.setdefault("first_token", now)
                    marks["last_token"] = now
                else:
                    marks.setdefault(event, now)
                    if event in ("complete", "error"):
                        final = {"event": event, **data}
    out = {
        "question": question, "language": language, "marks_s": marks, "token_events": tokens,
        "heartbeats": heartbeats, "provisional_chars": len(text),
        "final_status": final and final.get("status"), "final_code": final and final.get("code"),
        "final_answer": final and str(final.get("answer", ""))[:300],
        "final_citations": final and len(final.get("citations", [])),
        "final_warnings": final and [w["type"] for w in final.get("warnings", [])],
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))
    if len(sys.argv) > 4:
        Path(sys.argv[4]).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
