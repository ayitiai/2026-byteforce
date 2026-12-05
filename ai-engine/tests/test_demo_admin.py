import asyncio
import unittest

import httpx

from app.core.config import Settings
from app.demo.evaluation import CASES, EvaluationRunner
from app.main import create_app

TOKEN = {"Authorization": "Bearer test-only-secret"}


class FakeLLM:
    def __init__(self):
        self.model = "qwen2.5:3b"
        self.temperature = 0.1
        self.unloaded = []

    async def installed_models(self):
        return [
            {"name": "qwen2.5:3b", "size_bytes": 1, "parameter_size": "3.1B", "quantization": "Q4_K_M", "family": "qwen2", "loaded": True},
            {"name": "qwen2.5:1.5b", "size_bytes": 1, "parameter_size": "1.5B", "quantization": "Q4_K_M", "family": "qwen2", "loaded": False},
        ]

    async def unload(self, model):
        self.unloaded.append(model)

    def configure(self, *, model=None, temperature=None):
        if model is not None:
            self.model = model
        if temperature is not None:
            self.temperature = temperature


class FakeService:
    def __init__(self):
        self.settings = {"top_k": 4, "passage_chars": 600, "first_passage_chars": 1200}
        self.answers = 0
        self.gate = asyncio.Event()
        self.gate.set()

    def configure(self, *, top_k=None, passage_chars=None, first_passage_chars=None, citation_grounding=None, answer_words=None):
        for key, value in {"top_k": top_k, "passage_chars": passage_chars, "first_passage_chars": first_passage_chars,
                           "citation_grounding": citation_grounding, "answer_words": answer_words}.items():
            if value is not None:
                self.settings[key] = value

    async def search(self, question, corpora, top_k=None, **kwargs):
        await self.gate.wait()
        expected = next(c["expected"] for c in CASES if question in (c["q"], c.get("search_fr")))
        articles = expected or ["999"]
        return [{
            "chunk_id": f"c{i}", "document_title": "Constitution", "article_label": f"Article {article}",
            "article_number": article, "corpus_id": "CONSTITUTIONAL_RAG", "page_start": 1, "page_end": 1,
            "content": "Texte", "rrf_score": 0.03,
        } for i, article in enumerate(articles)], bool(corpora)

    async def answer(self, request, *, use_cache=True):
        assert use_cache is False, "benchmarks must never read the answer cache"
        self.answers += 1
        case = next(c for c in CASES if c["q"] == request.question)
        if not case["expected"]:
            return {"status": "partial", "code": "insufficient_evidence", "citations": [], "warnings": []}
        return {"status": "success", "citations": [{"source_id": f"chunk-{case['expected'][0]}"}], "warnings": [{"type": "demo_unverified"}]}


class FakeRepository:
    async def chunk_articles(self, ids):
        return {i: i.removeprefix("chunk-") for i in ids}


class AdminRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = create_app(Settings(service_token="test-only-secret"))
        self.service, self.llm = FakeService(), FakeLLM()
        self.app.state.demo_answer_service = self.service
        self.app.state.demo_llm = self.llm
        self.app.state.evaluation_runner = EvaluationRunner(self.service, FakeRepository(), self.llm)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_every_admin_route_requires_the_service_token(self):
        for method, path in [("GET", "models"), ("GET", "settings"), ("PATCH", "settings"), ("POST", "retrieval-test"),
                             ("GET", "evaluations"), ("POST", "evaluations")]:
            response = await self.client.request(method, f"/internal/v1/admin/rag/{path}", json={})
            self.assertIn(response.status_code, (401, 422), path)
            if response.status_code == 422:
                # Body validation may run first; the request must still be refused with a valid body.
                valid = {"PATCH": {}, "POST": {"query": "abc", "name": "ab", "kind": "retrieval"}}
                self.assertNotEqual((await self.client.request(method, f"/internal/v1/admin/rag/{path}", json=valid.get(method, {}))).status_code, 200)

    async def test_models_list_installed_llms_and_the_active_one(self):
        body = (await self.client.get("/internal/v1/admin/rag/models", headers=TOKEN)).json()
        self.assertEqual(body["active_llm"], "qwen2.5:3b")
        self.assertEqual([m["name"] for m in body["llms"]], ["qwen2.5:3b", "qwen2.5:1.5b"])

    async def test_settings_patch_applies_valid_values(self):
        response = await self.client.patch("/internal/v1/admin/rag/settings", headers=TOKEN,
                                           json={"llm_model": "qwen2.5:1.5b", "temperature": 0.2, "top_k": 3})
        self.assertEqual(response.status_code, 200)
        self.assertEqual((self.llm.model, self.llm.temperature, self.service.settings["top_k"]), ("qwen2.5:1.5b", 0.2, 3))
        self.assertEqual(self.llm.unloaded, ["qwen2.5:3b"])
        self.assertTrue(response.json()["abstain_without_sources"])

    async def test_settings_patch_rejects_unknown_models_bad_ranges_and_extra_fields(self):
        for body in ({"llm_model": "gpt-4o"}, {"temperature": 1.5}, {"top_k": 0}, {"abstain_without_sources": False},
                     {"passage_chars": 1500, "first_passage_chars": 600}):
            response = await self.client.patch("/internal/v1/admin/rag/settings", headers=TOKEN, json=body)
            self.assertEqual(response.status_code, 422, body)
        self.assertEqual(self.llm.model, "qwen2.5:3b")

    async def test_retrieval_test_returns_passages_without_generation(self):
        response = await self.client.post("/internal/v1/admin/rag/retrieval-test", headers=TOKEN,
                                          json={"query": CASES[0]["q"], "corpus": "CONSTITUTIONAL_RAG", "top_k": 4})
        passage = response.json()["passages"][0]
        self.assertEqual((passage["article"], passage["score"]), ("Article 135", 0.03))
        self.assertEqual(self.service.answers, 0)

    async def test_retrieval_test_accepts_a_creole_question_and_reference_translation(self):
        case = {"id": "test-creole-query", "lang": "ht", "corpus": "CONSTITUTIONAL_RAG",
                "expected": ["24-2"], "q": "Eske lapolis gen dwa arete mwen san manda?",
                "search_fr": "La police peut-elle arrêter une personne sans mandat ?"}
        CASES.append(case)
        try:
            response = await self.client.post(
                "/internal/v1/admin/rag/retrieval-test", headers=TOKEN,
                json={"query": case["q"], "translated_query": case["search_fr"],
                      "language": "ht", "corpus": case["corpus"], "top_k": 4},
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["passages"][0]["article"], "Article 24-2")
        finally:
            CASES.remove(case)

    async def test_retrieval_benchmark_runs_in_background_and_reports_metrics(self):
        self.service.gate.clear()
        started = await self.client.post("/internal/v1/admin/rag/evaluations", headers=TOKEN, json={"name": "base", "kind": "retrieval"})
        self.assertEqual(started.status_code, 202)
        busy = await self.client.post("/internal/v1/admin/rag/evaluations", headers=TOKEN, json={"name": "again", "kind": "retrieval"})
        self.assertEqual(busy.status_code, 409)
        running = (await self.client.get("/internal/v1/admin/rag/evaluations", headers=TOKEN)).json()["items"][0]
        self.assertEqual(running["status"], "running")
        self.service.gate.set()
        await asyncio.sleep(0.05)
        job = (await self.client.get("/internal/v1/admin/rag/evaluations", headers=TOKEN)).json()["items"][0]
        self.assertEqual(job["status"], "completed")
        self.assertEqual(job["metrics"]["source_recall"], 1.0)
        self.assertEqual(job["metrics"]["recall_at_5"], 1.0)
        self.assertEqual(job["metrics"]["recall_at_10"], 1.0)
        self.assertIn("precision_at_5", job["metrics"])
        self.assertIn("ndcg_at_10", job["metrics"])
        self.assertEqual(job["progress"]["done"], job["progress"]["total"])

    async def test_retrieval_benchmark_reports_multi_article_coverage(self):
        case = {"id": "test-multi", "lang": "fr", "corpus": "CONSTITUTIONAL_RAG",
                "expected": ["24-2", "24-3"], "q": "Question multi-articles de test ?"}
        CASES.append(case)
        try:
            runner = EvaluationRunner(self.service, FakeRepository(), self.llm)
            runner.start("multi", "retrieval")
            await asyncio.sleep(0.05)
            job = runner.jobs[0]
            self.assertEqual(job["status"], "completed")
            self.assertEqual(job["metrics"]["multi_article_coverage_at_10"], 1.0)
        finally:
            CASES.remove(case)

    async def test_answer_benchmark_scores_citations_and_abstention(self):
        await self.client.post("/internal/v1/admin/rag/evaluations", headers=TOKEN, json={"name": "llm", "kind": "answers"})
        await asyncio.sleep(0.05)
        job = (await self.client.get("/internal/v1/admin/rag/evaluations", headers=TOKEN)).json()["items"][0]
        self.assertEqual(job["status"], "completed")
        self.assertEqual(job["model"], "qwen2.5:3b")
        self.assertEqual((job["metrics"]["source_recall"], job["metrics"]["citation_precision"], job["metrics"]["abstention"]), (1.0, 1.0, 1.0))

    async def test_answer_benchmark_records_a_failed_question_and_continues(self):
        from app.demo.llm import LLMUnavailable
        original = self.service.answer

        async def flaky(request, *, use_cache=True):
            if request.language == "ht":
                raise LLMUnavailable("Local LLM output was truncated (max tokens reached)")
            return await original(request, use_cache=use_cache)

        self.service.answer = flaky
        await self.client.post("/internal/v1/admin/rag/evaluations", headers=TOKEN, json={"name": "llm", "kind": "answers"})
        await asyncio.sleep(0.05)
        job = (await self.client.get("/internal/v1/admin/rag/evaluations", headers=TOKEN)).json()["items"][0]
        self.assertEqual(job["status"], "completed")
        self.assertEqual(job["progress"]["done"], job["progress"]["total"])
        failed = [c for c in job["cases"] if c["status"] == "error"]
        self.assertEqual([c["id"] for c in failed], ["ht-const-president"])
        self.assertIn("truncated", failed[0]["error"])
        self.assertEqual(job["metrics"]["errors"], 1)
        self.assertEqual(job["metrics"]["source_recall"], 0.75)

    async def test_creole_benchmark_runs_every_creole_question(self):
        started = await self.client.post("/internal/v1/admin/rag/evaluations", headers=TOKEN, json={"name": "kreyol", "kind": "answers_creole"})
        self.assertEqual(started.status_code, 202)
        await asyncio.sleep(0.05)
        job = (await self.client.get("/internal/v1/admin/rag/evaluations", headers=TOKEN)).json()["items"][0]
        creole = [c["id"] for c in CASES if c["lang"] == "ht"]
        self.assertEqual([c["id"] for c in job["cases"]], creole)
        self.assertGreaterEqual(len(creole), 9)
        self.assertEqual(job["metrics"]["abstention"], 1.0)

    async def test_admin_routes_are_unavailable_outside_demo_mode(self):
        self.app.state.demo_answer_service = None
        response = await self.client.get("/internal/v1/admin/rag/settings", headers=TOKEN)
        self.assertEqual(response.status_code, 503)


if __name__ == "__main__":
    unittest.main()
