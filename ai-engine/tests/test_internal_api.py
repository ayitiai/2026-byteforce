import unittest
import httpx
from app.core.config import Settings
from app.main import create_app
from app.retrieval.models import RetrievalResponse, RetrievalTimings


class InternalAPITests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = create_app(Settings(service_token="test-only-secret"))
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_health_has_no_service_metadata(self):
        response = await self.client.get("/healthz")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    async def test_embedding_status_is_private_and_contains_no_cache_or_secret(self):
        denied = await self.client.get("/internal/v1/embedding/status")
        self.assertEqual(denied.status_code, 401)
        response = await self.client.get(
            "/internal/v1/embedding/status",
            headers={"Authorization": "Bearer test-only-secret"},
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "disabled")
        self.assertNotIn("cache_dir", body)
        self.assertNotIn("service_token", body)

    async def test_openapi_documents_are_disabled(self):
        response = await self.client.get("/openapi.json")
        self.assertEqual(response.status_code, 404)

    async def test_private_route_requires_service_token(self):
        response = await self.client.post("/internal/v1/answers", json={"question": "Q", "jurisdictions": ["HT"], "language": "fr"})
        self.assertEqual(response.status_code, 401)

    async def test_authenticated_request_fails_closed_without_fabricating_answer(self):
        response = await self.client.post(
            "/internal/v1/answers",
            headers={"Authorization": "Bearer test-only-secret", "X-Request-Id": "corr-test"},
            json={"question": "Question juridique", "jurisdictions": ["HT"], "language": "fr"},
        )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"]["code"], "rag_pipeline_not_ready")
        self.assertEqual(response.headers["x-request-id"], "corr-test")

    async def test_retrieval_route_is_private_and_fails_closed_when_not_configured(self):
        denied = await self.client.post(
            "/internal/v1/retrieve",
            json={"contract_version": "legal-retrieval/v1", "query": "Article 12", "language": "fr"},
        )
        self.assertEqual(denied.status_code, 401)
        response = await self.client.post(
            "/internal/v1/retrieve",
            headers={"Authorization": "Bearer test-only-secret"},
            json={"contract_version": "legal-retrieval/v1", "query": "Article 12", "language": "fr"},
        )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"]["code"], "retrieval_not_ready")
        self.assertNotIn("database", response.text.lower())

    async def test_retrieval_route_serializes_an_empty_v1_result(self):
        class EmptyRetrievalService:
            async def retrieve(self, body):
                self.request = body
                return RetrievalResponse(
                    contract_version="legal-retrieval/v1",
                    dense=[],
                    lexical=[],
                    hybrid=[],
                    timings=RetrievalTimings(
                        query_embedding_ms=0,
                        vector_search_ms=0,
                        lexical_search_ms=0,
                        hybrid_fusion_ms=0,
                        total_ms=0,
                        eligible_document_count=0,
                        retrieved_passage_count=0,
                        model_revision="synthetic-test-revision",
                    ),
                )

        service = EmptyRetrievalService()
        self.app.state.retrieval_service = service
        response = await self.client.post(
            "/internal/v1/retrieve",
            headers={"Authorization": "Bearer test-only-secret"},
            json={"contract_version": "legal-retrieval/v1", "query": "synthetic fixture query", "language": "fr"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(service.request.jurisdictions, ["HT"])
        self.assertEqual(response.json()["hybrid"], [])
        self.assertEqual(response.json()["timings"]["retrieved_passage_count"], 0)

    async def test_generation_routes_remain_disabled(self):
        headers = {"Authorization": "Bearer test-only-secret"}
        requests = (
            ("/internal/v1/answers", {"question": "Q", "jurisdictions": ["HT"], "language": "fr"}),
            ("/internal/v1/analyze", {"query": "Q", "jurisdiction": "HT"}),
            ("/internal/v1/explain", {"text": "Q", "jurisdiction": "HT"}),
        )
        for path, body in requests:
            with self.subTest(path=path):
                response = await self.client.post(path, headers=headers, json=body)
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json()["detail"]["code"], "rag_pipeline_not_ready")

    async def test_unknown_request_fields_are_rejected(self):
        response = await self.client.post(
            "/internal/v1/explain",
            headers={"Authorization": "Bearer test-only-secret"},
            json={"text": "x", "jurisdiction": "HT", "secret": "unexpected"},
        )
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
