"""Retrieval quality on the gold set (data/evaluations/retrieval_gold_v1.json), no generation.

Runs the engine's own search (DemoAnswerService.search) for every case and
scores passages against the case targets (article numbers or content
patterns, per corpus): Recall@5, Recall@10, Precision@5, MRR, nDCG@10,
multi-article coverage, and recall within the passages the pipeline actually
gives the model ("context recall").

Comparing two versions of the code: run once per code root. Creole questions
are translated for search once by the local model and the translation is
cached (--translations), so both runs search with the same translation and
only the retrieval code differs.

Usage (from ai-engine/, demo database and Ollama running, .env.demo loaded):
  .venv/Scripts/python.exe scripts/eval_retrieval_quality.py --code-root . --label after --out OUT.json \
      [--translations translations.json]
"""

from __future__ import annotations

import argparse
import asyncio
import inspect
import json
import math
import os
import re
import sys
import time
from pathlib import Path

GOLD = Path(__file__).resolve().parents[1] / "data/evaluations/retrieval_gold_v1.json"


def satisfied(target: dict, passage: dict) -> bool:
    if passage.get("corpus_id") != target["corpus"]:
        return False
    if "articles" in target and passage.get("article_number") in target["articles"]:
        return True
    return bool(target.get("pattern")) and re.search(target["pattern"], passage.get("content") or "", re.IGNORECASE) is not None


def score(case: dict, passages: list[dict], context_k: int) -> dict:
    targets = case["targets"]

    def recall(k: int) -> float:
        top = passages[:k]
        return sum(any(satisfied(t, p) for p in top) for t in targets) / len(targets)

    relevant = [any(satisfied(t, p) for t in targets) for p in passages]
    first = next((i for i, r in enumerate(relevant, 1) if r), None)
    dcg = sum(1 / math.log2(i + 1) for i, r in enumerate(relevant[:10], 1) if r)
    ideal = sum(1 / math.log2(i + 1) for i in range(1, min(len(targets), 10) + 1))
    return {
        "recall_at_5": recall(5), "recall_at_10": recall(10), "context_recall": recall(context_k),
        "precision_at_5": sum(relevant[:5]) / 5, "mrr": 1 / first if first else 0.0,
        "ndcg_at_10": min(1.0, dcg / ideal) if ideal else 0.0, "context_k": context_k,
    }


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--code-root", required=True)
    parser.add_argument("--label", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--translations", default=None)
    args = parser.parse_args()
    args.out = str(Path(args.out).resolve())
    if args.translations:
        args.translations = str(Path(args.translations).resolve())
    root = Path(args.code_root).resolve()
    sys.path.insert(0, str(root))
    os.chdir(root)

    from app.core.config import Settings
    from app.demo.answer import DemoAnswerService
    from app.demo.config import DemoSettings
    from app.demo.llm import OllamaClient
    from app.demo.retrieval import DemoRetrievalRepository
    from app.embedding.runtime import EmbeddingRuntime

    demo = DemoSettings.from_env()
    service = DemoAnswerService(
        EmbeddingRuntime(Settings.from_env()), DemoRetrievalRepository(demo.database_url),
        OllamaClient(demo.ollama_base_url, demo.ollama_model, demo.ollama_timeout_seconds),
        candidates=demo.candidates, top_k=demo.top_k, passage_chars=demo.passage_chars,
        first_passage_chars=demo.first_passage_chars,
    )
    new_api = "language" in inspect.signature(service.search).parameters
    gold = json.loads(GOLD.read_text(encoding="utf-8"))
    cache_path = Path(args.translations) if args.translations else None
    translations = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path and cache_path.exists() else {}

    results = []
    for case in gold["cases"]:
        question = case["question"]
        translated = None
        if case["language"] == "ht":
            translated = translations.get(case["id"])
            if translated is None:
                translated = await service._translate_for_search(question)
                translations[case["id"]] = translated
        started = time.perf_counter()
        if new_api:
            passages, _ = await service.search(question, [], 10, language=case["language"], translated_question=translated)
        else:
            passages, _ = await service.search(translated or question, [], 10)
        latency = time.perf_counter() - started
        # What the answer pipeline hands to the model: the configured top_k, or
        # the facet-dependent limit when the code computes one.
        context_k = service._top_k
        if hasattr(service, "_context_limit"):
            context_k = service._context_limit(question, translated)
        else:
            try:
                from app.demo.query_expansion import split_subquestions
                context_k = min(8, service._top_k + max(0, len(split_subquestions(question)) - 1))
            except ImportError:
                pass
        row = {"id": case["id"], "group": case["group"], "language": case["language"],
               "latency_s": round(latency, 3),
               "retrieved": [f"{p.get('corpus_id', '?')[:5]}:{p.get('article_number')}" for p in passages[:10]],
               **score(case, passages, context_k)}
        results.append(row)
        print(f"{case['id']:38} R@5={row['recall_at_5']:.2f} ctx={row['context_recall']:.2f}@{context_k} "
              f"MRR={row['mrr']:.2f} {row['retrieved'][:5]}", flush=True)
    if cache_path:
        cache_path.write_text(json.dumps(translations, ensure_ascii=False, indent=1), encoding="utf-8")

    def mean(key: str, rows: list[dict]) -> float | None:
        return round(sum(r[key] for r in rows) / len(rows), 3) if rows else None

    groups = {
        "all": results,
        "creole": [r for r in results if r["language"] == "ht"],
        "french": [r for r in results if r["group"] == "french"],
        "multi_article": [r for r in results if r["group"].startswith("multi")],
    }
    summary = {name: {k: mean(k, rows) for k in ("recall_at_5", "recall_at_10", "context_recall", "precision_at_5", "mrr", "ndcg_at_10", "latency_s")}
               | {"cases": len(rows)} for name, rows in groups.items()}
    Path(args.out).write_text(json.dumps({"label": args.label, "code_root": str(root), "summary": summary, "cases": results},
                                         ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    await service._repository.close()


if __name__ == "__main__":
    asyncio.run(main())
