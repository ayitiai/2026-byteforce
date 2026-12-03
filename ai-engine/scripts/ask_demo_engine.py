"""Asks the private AI engine one question (loopback, service token read from .env.demo) and prints a summary.

Usage (repository root): ai-engine/.venv/Scripts/python.exe ai-engine/scripts/ask_demo_engine.py .env.demo "Question ?" fr [CORPUS[,CORPUS]] [label] [out.json]
The token is never printed. Stage timings are logged by the engine (ollama_call / demo_answer lines).
"""
import json, sys, time, urllib.request
from pathlib import Path
env = dict(l.split("=", 1) for l in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines() if "=" in l and not l.startswith("#"))
token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
q, lang = sys.argv[2], sys.argv[3]
corpora = sys.argv[4].split(",") if len(sys.argv) > 4 else ["GLOBAL_MULTI_CORPUS_RAG"]
body = json.dumps({"question": q, "jurisdictions": ["HT"], "language": lang, "corpora": corpora}).encode("utf-8")
req = urllib.request.Request("http://127.0.0.1:8000/internal/v1/answers", data=body, method="POST",
    headers={"content-type": "application/json", "authorization": f"Bearer {token}"})
t = time.perf_counter()
try:
    with urllib.request.urlopen(req, timeout=600) as r: out = json.loads(r.read())
except urllib.error.HTTPError as e:
    print("HTTP", e.code, e.read().decode()); sys.exit(1)
out["_seconds"] = round(time.perf_counter() - t, 1)
out["_label"] = sys.argv[5] if len(sys.argv) > 5 else ""
Path(sys.argv[6] if len(sys.argv) > 6 else "NUL").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8") if len(sys.argv) > 6 else None
print(json.dumps({k: out.get(k) for k in ("_seconds", "status", "code", "answer", "citations", "warnings", "limitations")}, ensure_ascii=False, indent=1))
