"""Small retrieval validation of the demo index (self-labelled, NOT legally reviewed).

Expected articles were identified by reading the indexed text itself (e.g. the
passage labelled "Article 135" starts with "Pour être élu Président de la
République"). This measures retrieval behaviour on the demo corpus; it is not a
legal evaluation dataset.

Usage: AI_ENGINE_DATABASE_URL=... python scripts/validate_demo_rag.py [--answers]
"""

import asyncio
import json
import os
from pathlib import Path
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.contracts.internal import AnswerRequest  # noqa: E402
from app.core.config import Settings  # noqa: E402
from app.demo.answer import DemoAnswerService  # noqa: E402
from app.demo.config import DemoSettings  # noqa: E402
from app.demo.llm import OllamaClient  # noqa: E402
from app.demo.retrieval import DemoRetrievalRepository  # noqa: E402
from app.embedding.runtime import EmbeddingRuntime  # noqa: E402

from app.demo.evaluation import ANSWER_CASES, CASES  # noqa: E402  (single labelled set)


async def main(with_answers: bool) -> None:
    demo = DemoSettings.from_env()
    embedding = EmbeddingRuntime(Settings.from_env())
    repo = DemoRetrievalRepository(os.environ["AI_ENGINE_DATABASE_URL"])
    llm = OllamaClient(demo.ollama_base_url, demo.ollama_model, demo.ollama_timeout_seconds)
    service = DemoAnswerService(embedding, repo, llm, candidates=demo.candidates, top_k=demo.top_k)
    results = []
    for case in CASES:
        question = case["q"]
        if case["lang"] == "ht":
            question = await service._translate_for_search(case["q"])
        rows = await repo.hybrid_search(question, await embedding.embed_query(question),
                                        [case["corpus"]] if case["corpus"] else [], candidates=20, top_k=demo.top_k)
        found = [r["article_number"] for r in rows]
        rank = next((i for i, n in enumerate(found, 1) if n in case["expected"]), None)
        results.append({"id": case["id"], "lang": case["lang"], "search_question": question,
                        "expected": case["expected"], "retrieved": found, "hit_rank": rank})
        print(json.dumps(results[-1], ensure_ascii=False), flush=True)
    labelled = [r for r in results if r["expected"]]
    summary = {
        "cases_with_expected_article": len(labelled),
        "hit_at_4": sum(1 for r in labelled if r["hit_rank"]) / len(labelled),
        "hit_at_1": sum(1 for r in labelled if r["hit_rank"] == 1) / len(labelled),
        "mrr_at_4": sum(1 / r["hit_rank"] for r in labelled if r["hit_rank"]) / len(labelled),
    }
    print(json.dumps(summary), flush=True)
    answers = []
    if with_answers:
        for case_id in ANSWER_CASES:
            case = next(c for c in CASES if c["id"] == case_id)
            started = time.perf_counter()
            request = AnswerRequest(question=case["q"], jurisdictions=["HT"], language=case["lang"],
                                    corpora=[case["corpus"]] if case["corpus"] else None)
            try:
                output = await service.answer(request)
                answers.append({"id": case_id, "seconds": round(time.perf_counter() - started, 1),
                                "status": output["status"], "code": output.get("code"),
                                "citations": len(output["citations"]), "answer": output["answer"],
                                "warnings": [w["type"] for w in output["warnings"] if isinstance(w, dict)]})
            except Exception as exc:  # report, do not hide
                answers.append({"id": case_id, "error": type(exc).__name__, "detail": str(exc)})
            print(json.dumps(answers[-1], ensure_ascii=False), flush=True)
    out = ROOT / "docs/audit/demo_rag_validation_results.json"
    out.write_text(json.dumps({"generated_at": time.strftime("%Y-%m-%dT%H:%M:%S"), "model": demo.ollama_model,
                               "top_k": demo.top_k, "summary": summary, "retrieval": results, "answers": answers},
                              ensure_ascii=False, indent=2), encoding="utf-8")
    await repo.close()


if __name__ == "__main__":
    asyncio.run(main("--answers" in sys.argv))
