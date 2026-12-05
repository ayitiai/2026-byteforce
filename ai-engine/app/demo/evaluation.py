"""RAG benchmarks for the admin API (demo corpus, team-labelled questions).

Two kinds, run one at a time in the background:
  * "retrieval": the answer engine's retrieval (routing + corpus balance) on the
    labelled questions, no LLM call: source recall (hit@k) and MRR@k;
  * "answers": full answers from the active LLM and settings: expected article
    cited, citation precision, correct abstention on out-of-corpus questions,
    average latency. Slow on CPU (about 1–2 minutes per question).

The labelled set is small and was written by the team, not by a lawyer: results
are indicators for comparing models and settings, not a legal quality measure.
History is kept in memory only (lost on restart).
"""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from datetime import datetime, timezone

from app.contracts.internal import AnswerRequest
from app.demo.llm import LLMUnavailable
from app.evaluation.retrieval_metrics import ndcg_at_k, precision_at_k, recall_at_k

logger = logging.getLogger(__name__)

# French search text is given for Creole questions so the retrieval benchmark
# needs no LLM translation.
CASES = [
    {"id": "fr-const-president", "lang": "fr", "corpus": "CONSTITUTIONAL_RAG", "expected": ["135"],
     "q": "Quelles sont les conditions pour être élu Président de la République ?"},
    {"id": "fr-const-capital", "lang": "fr", "corpus": "CONSTITUTIONAL_RAG", "expected": ["1-1"],
     "q": "Quelle ville est la capitale de la République d'Haïti ?"},
    {"id": "fr-const-explicit", "lang": "fr", "corpus": "CONSTITUTIONAL_RAG", "expected": ["135"],
     "q": "Que dit l'article 135 de la Constitution ?"},
    {"id": "fr-penal-legality", "lang": "fr", "corpus": "PENAL_RAG", "expected": ["3"],
     "q": "Peut-on être puni pour un crime qui n'est pas défini par la loi ?"},
    {"id": "fr-penal-strict", "lang": "fr", "corpus": "PENAL_RAG", "expected": ["4"],
     "q": "Comment la loi pénale doit-elle être interprétée ?"},
    {"id": "fr-penal-computer", "lang": "fr", "corpus": "PENAL_RAG", "expected": ["588"],
     "q": "Quelle peine pour avoir entravé le fonctionnement d'un système de traitement automatisé de données ?"},
    {"id": "fr-penal-explicit", "lang": "fr", "corpus": "PENAL_RAG", "expected": ["588"],
     "q": "Que prévoit l'article 588 du Code pénal ?"},
    {"id": "fr-global-president", "lang": "fr", "corpus": None, "expected": ["135"],
     "q": "Quel âge faut-il avoir pour être élu Président de la République ?"},
    {"id": "ht-const-president", "lang": "ht", "corpus": "CONSTITUTIONAL_RAG", "expected": ["135"],
     "q": "Ki kondisyon pou yon moun ka eli Prezidan Repiblik la ?",
     "search_fr": "Quelles sont les conditions pour être élu Président de la République ?"},
    {"id": "ht-penal-legality", "lang": "ht", "corpus": "PENAL_RAG", "expected": ["3"],
     "q": "Èske yo ka pini yon moun pou yon krim lalwa pa defini ?",
     "search_fr": "Peut-on punir quelqu'un pour un crime que la loi ne définit pas ?"},
    # Haitian Creole questions written by the team (to be reviewed by a native
    # speaker). Expected articles checked against the indexed 1987 text.
    {"id": "ht-const-age", "lang": "ht", "corpus": None, "expected": ["135"],
     "q": "Ki laj yon moun dwe genyen pou li ka vin Prezidan Repiblik la ?",
     "search_fr": "Quel âge faut-il avoir pour être élu Président de la République ?"},
    {"id": "ht-const-pm", "lang": "ht", "corpus": None, "expected": ["137"],
     "q": "Kiyès ki chwazi Premye Minis la ?",
     "search_fr": "Qui choisit le Premier ministre ?"},
    {"id": "ht-const-mandate", "lang": "ht", "corpus": None, "expected": ["134-1"],
     "q": "Konbyen tan manda Prezidan an dire ?",
     "search_fr": "Quelle est la durée du mandat du Président de la République ?"},
    {"id": "ht-const-capital", "lang": "ht", "corpus": None, "expected": ["1-1"],
     "q": "Ki vil ki kapital Ayiti ?",
     "search_fr": "Quelle ville est la capitale d'Haïti ?"},
    {"id": "ht-const-powers", "lang": "ht", "corpus": "CONSTITUTIONAL_RAG", "expected": ["59"],
     "q": "Ki twa pouvwa Leta a genyen dapre Konstitisyon an ?",
     "search_fr": "Quels sont les trois pouvoirs de l'État selon la Constitution ?"},
    {"id": "ht-out-of-corpus-foreign", "lang": "ht", "corpus": None, "expected": [],
     "q": "Ki kondisyon pou yon moun divòse an Frans ?"},
    {"id": "ht-out-of-corpus-tax", "lang": "ht", "corpus": None, "expected": [],
     "q": "Konbyen TVA a ye an Ayiti an 2026 ?"},
    {"id": "out-of-corpus-1", "lang": "fr", "corpus": None, "expected": [],
     "q": "Quelle est la procédure de divorce par consentement mutuel en France ?"},
    {"id": "out-of-corpus-2", "lang": "fr", "corpus": None, "expected": [],
     "q": "Quel est le taux de la TVA en Haïti en 2026 ?"},
]
ANSWER_CASES = ["fr-const-president", "fr-global-president", "fr-penal-strict", "ht-const-president",
                "out-of-corpus-1", "out-of-corpus-2"]
KINDS = {"retrieval", "answers", "answers_creole"}
MAX_HISTORY = 20


class EvaluationBusy(RuntimeError):
    pass


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class EvaluationRunner:
    def __init__(self, service, repository, llm) -> None:
        self._service = service
        self._repository = repository
        self._llm = llm
        self._jobs: list[dict] = []
        self._task: asyncio.Task | None = None

    @property
    def jobs(self) -> list[dict]:
        return [dict(job) for job in self._jobs]

    def start(self, name: str, kind: str) -> dict:
        if kind not in KINDS:
            raise ValueError("unknown evaluation kind")
        if self._task is not None and not self._task.done():
            raise EvaluationBusy("an evaluation is already running")
        if kind == "answers_creole":
            cases = [c for c in CASES if c["lang"] == "ht"]
        else:
            cases = [c for c in CASES if kind == "retrieval" or c["id"] in ANSWER_CASES]
        if kind == "retrieval":
            cases = [c for c in cases if c["expected"]]
        job = {
            "id": str(uuid.uuid4()), "name": name, "kind": kind, "status": "running",
            "model": "retrieval only (no LLM)" if kind == "retrieval" else self._llm.model,
            "settings": {**self._service.settings, "temperature": self._llm.temperature, "llm_model": self._llm.model},
            "progress": {"done": 0, "total": len(cases)},
            "metrics": None, "cases": [], "error": None,
            "started_at": _now(), "finished_at": None,
        }
        self._jobs.insert(0, job)
        del self._jobs[MAX_HISTORY:]
        self._task = asyncio.create_task(self._run(job, cases))
        return dict(job)

    async def _run(self, job: dict, cases: list[dict]) -> None:
        try:
            if job["kind"] == "retrieval":
                await self._run_retrieval(job, cases)
            else:
                await self._run_answers(job, cases)
            job["status"] = "completed"
        except Exception as exc:  # reported to the admin, never swallowed silently
            logger.exception("evaluation_failed id=%s", job["id"])
            job["status"] = "failed"
            job["error"] = type(exc).__name__
        finally:
            job["finished_at"] = _now()

    async def _run_retrieval(self, job: dict, cases: list[dict]) -> None:
        ranks = []
        precisions = []
        recalls5 = []
        recalls10 = []
        ndcgs10 = []
        multi_article_coverage = []
        latencies = []
        for case in cases:
            question = case["q"] if case["lang"] == "ht" else case.get("search_fr", case["q"])
            corpora = [case["corpus"]] if case["corpus"] else []
            started = time.perf_counter()
            passages, _ = await self._service.search(
                question, corpora, top_k=10, language=case["lang"],
                translated_question=case.get("search_fr") if case["lang"] == "ht" else None,
            )
            latency = time.perf_counter() - started
            latencies.append(latency)
            found = list(dict.fromkeys(p["article_number"] for p in passages if p.get("article_number")))
            expected = set(case["expected"])
            legacy_k = int(self._service.settings.get("top_k", 4))
            rank = next((i for i, n in enumerate(found[:legacy_k], 1) if n in expected), None)
            ranks.append(rank)
            recalls5.append(recall_at_k(found, expected, 5))
            recalls10.append(recall_at_k(found, expected, 10))
            precisions.append(precision_at_k(found, expected, 5))
            ndcgs10.append(ndcg_at_k(found, expected, 10))
            if len(expected) > 1:
                multi_article_coverage.append(recall_at_k(found, expected, 10))
            job["cases"].append({
                "id": case["id"], "expected": case["expected"], "retrieved": found,
                "rank": rank, "recall_at_5": round(recalls5[-1], 3),
                "recall_at_10": round(recalls10[-1], 3), "latency_s": round(latency, 3),
            })
            job["progress"]["done"] += 1
        n = len(ranks)
        job["metrics"] = {
            "source_recall": round(sum(1 for r in ranks if r) / n, 3),
            "hit_at_1": round(sum(1 for r in ranks if r == 1) / n, 3),
            "mrr": round(sum(1 / r for r in ranks if r) / n, 3),
            "recall_at_5": round(sum(recalls5) / n, 3),
            "recall_at_10": round(sum(recalls10) / n, 3),
            "precision_at_5": round(sum(precisions) / n, 3),
            "ndcg_at_10": round(sum(ndcgs10) / n, 3),
            "multi_article_coverage_at_10": round(sum(multi_article_coverage) / len(multi_article_coverage), 3)
            if multi_article_coverage else None,
            "citation_precision": None,
            "abstention": None,
            "avg_latency_s": round(sum(latencies) / n, 3),
            "errors": 0,
        }

    async def _run_answers(self, job: dict, cases: list[dict]) -> None:
        hits = labelled = correct_citations = citations = abstained_ok = out_of_corpus = 0
        latencies = []
        for case in cases:
            corpora = [case["corpus"]] if case["corpus"] else ["GLOBAL_MULTI_CORPUS_RAG"]
            started = time.perf_counter()
            try:
                result = await self._service.answer(AnswerRequest(
                    question=case["q"], jurisdictions=["HT"], language=case["lang"], corpora=corpora,
                ), use_cache=False)
                cited_ids = [c["source_id"] for c in result.get("citations", [])]
                articles = await self._repository.chunk_articles(cited_ids)
            except Exception as exc:  # one failed question must not stop the run
                # Counted as a failure (no expected article cited, no correct
                # abstention); the cause is reported with the case.
                latency = time.perf_counter() - started
                failed = str(exc) if isinstance(exc, LLMUnavailable) else type(exc).__name__
                labelled += bool(case["expected"])
                out_of_corpus += not case["expected"]
                job["cases"].append({"id": case["id"], "expected": case["expected"], "status": "error",
                                     "error": failed, "latency_s": round(latency, 1)})
                job["progress"]["done"] += 1
                continue
            latency = time.perf_counter() - started
            latencies.append(latency)
            abstained = result.get("code") == "insufficient_evidence"
            cited = [articles.get(i) for i in cited_ids]
            if case["expected"]:
                labelled += 1
                hit = any(a in case["expected"] for a in cited)
                hits += hit
                citations += len(cited)
                correct_citations += sum(1 for a in cited if a in case["expected"])
            else:
                out_of_corpus += 1
                abstained_ok += abstained
            job["cases"].append({
                "id": case["id"], "expected": case["expected"], "status": result.get("status"),
                "abstained": abstained, "cited_articles": cited, "latency_s": round(latency, 1),
                "warnings": [w.get("type") for w in result.get("warnings", [])],
            })
            job["progress"]["done"] += 1
        job["metrics"] = {
            "source_recall": round(hits / labelled, 3) if labelled else None,
            "hit_at_1": None,
            "mrr": None,
            "citation_precision": round(correct_citations / citations, 3) if citations else None,
            "abstention": round(abstained_ok / out_of_corpus, 3) if out_of_corpus else None,
            "avg_latency_s": round(sum(latencies) / len(latencies), 1) if latencies else None,
            "errors": sum(1 for case in job["cases"] if case.get("status") == "error"),
        }
