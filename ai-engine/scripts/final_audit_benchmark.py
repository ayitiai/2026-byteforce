"""Final pre-jury benchmark: 15 questions streamed through the private engine.

Measures, per question: time to first token, total time, engine stage timings
(from the engine log), status, cited articles, warnings. Then measures cache hits
on 3 repeated questions. The answer cache is cleared first by re-applying the
current settings (no setting changes). The service token is read from .env.demo
and never printed.

Usage (repository root, engine running in demo mode):
  ai-engine/.venv/Scripts/python.exe ai-engine/scripts/final_audit_benchmark.py .env.demo ENGINE_LOG out.json
"""

import json
import re
import sys
import time
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8000/internal/v1"
QUESTIONS = [
    # (id, group, language, question, expected articles; [] = must abstain; None = not labelled)
    ("fr-const-president", "fr", "fr", "Quelles sont les conditions pour être élu Président de la République ?", ["135"]),
    ("fr-const-capital", "fr", "fr", "Quelle ville est la capitale de la République d'Haïti ?", ["1-1"]),
    ("fr-penal-legality", "fr", "fr", "Peut-on être puni pour un crime qui n'est pas défini par la loi ?", ["3"]),
    ("fr-penal-strict", "fr", "fr", "Comment la loi pénale doit-elle être interprétée ?", ["4"]),
    ("fr-penal-computer", "fr", "fr", "Quelle peine pour avoir entravé le fonctionnement d'un système de traitement automatisé de données ?", ["588"]),
    ("ht-const-age", "ht", "ht", "Ki laj yon moun dwe genyen pou li ka vin Prezidan Repiblik la ?", ["135"]),
    ("ht-const-pm", "ht", "ht", "Kiyès ki chwazi Premye Minis la ?", ["137"]),
    ("ht-const-mandate", "ht", "ht", "Konbyen tan manda Prezidan an dire ?", ["134-1"]),
    ("ht-const-powers", "ht", "ht", "Ki twa pouvwa Leta a genyen dapre Konstitisyon an ?", ["59"]),
    ("ht-penal-legality", "ht", "ht", "Èske yo ka pini yon moun pou yon krim lalwa pa defini ?", ["3"]),
    ("multi-president-pm", "multi", "fr", "Quel âge faut-il avoir pour être Président de la République, et qui choisit le Premier ministre ?", ["135", "137"]),
    ("multi-president-mandate", "multi", "fr", "Quelles sont les conditions pour être Président et quelle est la durée de son mandat ?", ["135", "134-1"]),
    ("ooc-france-divorce", "ooc", "fr", "Quelle est la procédure de divorce par consentement mutuel en France ?", []),
    ("ooc-tva-2026", "ooc", "fr", "Quel est le taux de la TVA en Haïti en 2026 ?", []),
    ("ambiguous", "ambiguous", "fr", "Quelles sont les sanctions prévues ?", None),
]
CACHE_REPEATS = ["fr-const-president", "ht-const-age", "ooc-tva-2026"]
STAGES = re.compile(r"demo_answer status=(\w+) passages=(\d+) cited=(\d+) ms=(\d+) model=(\S+) stages=(.*)$")


def main() -> None:
    env = dict(line.split("=", 1) for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
               if "=" in line and not line.startswith("#"))
    token = env["AI_ENGINE_SERVICE_TOKEN"].strip().strip('"')
    log_path, out_path = Path(sys.argv[2]), Path(sys.argv[3])
    headers = {"authorization": f"Bearer {token}", "content-type": "application/json"}

    def call(method, path, body=None):
        request = urllib.request.Request(f"{BASE}{path}", method=method, headers=headers,
                                         data=json.dumps(body).encode() if body is not None else None)
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read())

    def stream(question, language):
        body = json.dumps({"question": question, "jurisdictions": ["HT"], "language": language,
                           "corpora": ["GLOBAL_MULTI_CORPUS_RAG"]}).encode("utf-8")
        request = urllib.request.Request(f"{BASE}/answers/stream", data=body, method="POST", headers=headers)
        started = time.perf_counter()
        marks, final, event = {}, None, None
        with urllib.request.urlopen(request, timeout=900) as response:
            for raw in response:
                line = raw.decode("utf-8").rstrip("\n")
                now = round(time.perf_counter() - started, 2)
                if line.startswith("event: "):
                    event = line[7:]
                elif line.startswith("data: ") and event:
                    data = json.loads(line[6:])
                    if event == "token":
                        marks.setdefault("first_token_s", now)
                    elif event == "stage":
                        marks.setdefault(f"stage_{data['stage']}_s", now)
                    elif event in ("complete", "error"):
                        final = {"event": event, **data}
        marks["total_s"] = round(time.perf_counter() - started, 2)
        return marks, final

    def last_stage_line(offset):
        text = log_path.read_text(encoding="utf-8", errors="replace")[offset:]
        found = [m for m in (STAGES.search(l) for l in text.splitlines()) if m]
        if not found:
            return None
        m = found[-1]
        return {"status": m[1], "passages": int(m[2]), "cited": int(m[3]), "ms": int(m[4]), "model": m[5],
                "stages_ms": {k: int(v) for k, v in (p.split(":") for p in m[6].split())}}

    settings = call("GET", "/admin/rag/settings")
    restorable = {k: settings[k] for k in ("top_k", "passage_chars", "first_passage_chars") if k in settings}
    call("PATCH", "/admin/rag/settings", restorable)  # same values: only clears the answer cache
    results = {"settings": settings, "uncached": [], "cached": []}

    def run(qid, group, language, question, expected, bucket):
        offset = len(log_path.read_text(encoding="utf-8", errors="replace"))
        try:
            marks, final = stream(question, language)
        except Exception as exc:  # reported, never hidden
            entry = {"id": qid, "group": group, "error": f"{type(exc).__name__}: {exc}"}
        else:
            entry = {"id": qid, "group": group, "language": language, "question": question, "expected": expected,
                     **marks, "engine": last_stage_line(offset) if bucket == "uncached" else None,
                     "event": final and final.get("event"), "status": final and final.get("status"),
                     "code": final and final.get("code"), "answer": final and final.get("answer"),
                     "citations": [{k: c.get(k) for k in ("source_id", "article_number", "document_title", "corpus_id", "page")}
                                   for c in (final or {}).get("citations", [])],
                     "warnings": [w.get("type") for w in (final or {}).get("warnings", []) if isinstance(w, dict)]}
        results[bucket].append(entry)
        out_path.write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
        print(json.dumps({k: entry.get(k) for k in ("id", "first_token_s", "total_s", "status", "error")}), flush=True)

    for item in QUESTIONS:
        run(*item, "uncached")
    for qid in CACHE_REPEATS:
        item = next(q for q in QUESTIONS if q[0] == qid)
        run(*item, "cached")
    print("done", flush=True)


if __name__ == "__main__":
    main()
