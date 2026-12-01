"""Compares global retrieval strategies on the labelled validation questions (retrieval only, no LLM).

unrouted: one global ranking; routed: corpus inferred from explicit cues; balanced: routed, else
best passages of each corpus (what DemoAnswerService does). Run from ai-engine/ with .env.demo at the
repository root: .venv/Scripts/python.exe scripts/eval_global_retrieval.py
"""
import asyncio, json, os, sys
from pathlib import Path
sys.path.insert(0, os.getcwd()); sys.path.insert(0, "scripts")
for l in Path("../.env.demo").read_text(encoding="utf-8").splitlines():
    if "=" in l and not l.startswith("#"):
        k, v = l.split("=", 1); os.environ.setdefault(k, v.strip().strip('"'))
os.environ["HF_HUB_OFFLINE"] = "1"
from validate_demo_rag import CASES
from app.core.config import Settings
from app.embedding.runtime import EmbeddingRuntime
from app.demo.retrieval import DemoRetrievalRepository
from app.demo.answer import route_corpora
# Creole questions: French translations recorded by the validation run (avoids LLM calls).
HT = {"ht-const-president": "Quelles sont les conditions pour être élu Président de la République ?",
      "ht-penal-legality": "Peut-on punir quelqu'un pour un crime que la loi ne définit pas ?"}
async def main():
    emb = EmbeddingRuntime(Settings.from_env()); repo = DemoRetrievalRepository(os.environ["AI_ENGINE_DATABASE_URL"])
    stats = {"unrouted": [], "routed": [], "balanced": []}
    for c in CASES:
        if not c["expected"]: continue
        q = HT.get(c["id"], c["q"]); v = await emb.embed_query(q)
        for mode in stats:
            corpora = route_corpora(f'{c["q"]} {q}', [])[0] if mode != "unrouted" else []
            if mode == "balanced" and not corpora:
                parts = [await repo.hybrid_search(q, v, [cid], candidates=20, top_k=2) for cid in ("CONSTITUTIONAL_RAG", "PENAL_RAG")]
                rows = sorted([r for part in parts for r in part], key=lambda r: -r["rrf_score"])
            else:
                rows = await repo.hybrid_search(q, v, corpora, candidates=20, top_k=4)
            found = [r["article_number"] for r in rows]
            rank = next((i for i, n in enumerate(found, 1) if n in c["expected"]), None)
            stats[mode].append(rank)
            print(mode, c["id"], corpora, found, rank)
    for mode, ranks in stats.items():
        n = len(ranks)
        print(json.dumps({"mode": mode, "n": n, "hit_at_4": round(sum(1 for r in ranks if r) / n, 2),
              "hit_at_1": round(sum(1 for r in ranks if r == 1) / n, 2), "mrr_at_4": round(sum(1 / r for r in ranks if r) / n, 3)}))
    await repo.close()
asyncio.run(main())
