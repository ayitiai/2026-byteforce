import asyncio
import json
import unittest

import httpx
from starlette.requests import Request

from app.api.routes.internal_stream import answer_stream
from app.contracts.internal import AnswerRequest
from app.core.config import Settings
from app.demo.answer import NOT_IN_FORCE_WARNING, DemoAnswerService
from app.demo.llm import AnswerTextExtractor, LLMUnavailable, OllamaClient
from app.main import create_app
from tests.test_demo_answer import FakeEmbedding, FakeRepository, GroundingEmbedding, passage, topic_passage

P_ID = "11111111-1111-4111-8111-111111111111"
Q_ID = "22222222-2222-4222-8222-222222222222"

TOKEN = {"Authorization": "Bearer test-only-secret"}


def parse_sse(text: str) -> list[tuple[str, dict]]:
    events = []
    for block in text.split("\n\n"):
        lines = [line for line in block.splitlines() if line and not line.startswith(":")]
        if not lines:
            continue
        event = next(line[7:] for line in lines if line.startswith("event: "))
        data = json.loads(next(line[6:] for line in lines if line.startswith("data: ")))
        events.append((event, data))
    return events


class ExtractorTests(unittest.TestCase):
    SOURCE = json.dumps({"answer": 'Ligne 1\nArt. "135" été [S1].', "used_sources": ["S1"], "insufficient_evidence": False},
                        ensure_ascii=True)

    def test_decodes_the_answer_value_whatever_the_fragment_size(self):
        for size in (1, 2, 3, 5, len(self.SOURCE)):
            extractor = AnswerTextExtractor()
            out = "".join(extractor.feed(self.SOURCE[i:i + size]) for i in range(0, len(self.SOURCE), size))
            self.assertEqual(out, 'Ligne 1\nArt. "135" été [S1].', size)

    def test_never_emits_other_fields(self):
        extractor = AnswerTextExtractor()
        text = extractor.feed('{"used_sources": ["S1"], "answer": "Oui", "insufficient_evidence": false}')
        self.assertEqual(text, "Oui")
        self.assertEqual(extractor.feed(', "extra": "secret"}'), "")


def ollama_transport(lines: list[dict] | None = None, status: int = 200, error: Exception | None = None):
    def handler(request: httpx.Request) -> httpx.Response:
        if error is not None:
            raise error
        body = "".join(json.dumps(line) + "\n" for line in (lines or []))
        return httpx.Response(status, content=body.encode())
    return httpx.MockTransport(handler)


class StreamingClientTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.original = httpx.AsyncClient

    def tearDown(self):
        httpx.AsyncClient = self.original

    def use(self, transport):
        original = self.original
        httpx.AsyncClient = lambda *args, **kwargs: original(transport=transport)

    async def collect(self):
        received = []

        async def on_text(text):
            received.append(text)
        result = await OllamaClient("http://127.0.0.1:11434", "m", 5).stream_json(
            system="s", user="u", schema={}, on_answer_text=on_text)
        return result, received

    async def test_streams_answer_text_and_returns_the_parsed_object(self):
        content = json.dumps({"answer": "Le Président [S1].", "used_sources": ["S1"], "insufficient_evidence": False})
        pieces = [content[i:i + 4] for i in range(0, len(content), 4)]
        self.use(ollama_transport([{"message": {"content": p}, "done": False} for p in pieces]
                                  + [{"message": {"content": ""}, "done": True, "done_reason": "stop", "eval_count": 9}]))
        result, received = await self.collect()
        self.assertEqual(result["used_sources"], ["S1"])
        self.assertEqual("".join(received), "Le Président [S1].")
        self.assertGreater(len(received), 1)

    async def test_failures_raise_llm_unavailable(self):
        cases = {
            "truncated": ollama_transport([{"message": {"content": '{"answer": "x'}, "done": True, "done_reason": "length"}]),
            "model error": ollama_transport([{"error": "model crashed"}]),
            "stream cut": ollama_transport([{"message": {"content": '{"answer": "x'}, "done": False}]),
            "http 500": ollama_transport(status=500),
            "timeout": ollama_transport(error=httpx.ReadTimeout("timeout")),
            "empty generation": ollama_transport([{"message": {"content": ""}, "done": True, "done_reason": "stop"}]),
        }
        for name, transport in cases.items():
            self.use(transport)
            with self.assertRaises(LLMUnavailable, msg=name):
                await self.collect()


class StreamingLLM:
    """Fake LLM: streams the answer field in small pieces, like Ollama."""
    model = "fake"
    temperature = 0.1

    def __init__(self, output, *, fail=False):
        self.output = output
        self.fail = fail

    async def generate_json(self, **kwargs):
        return self.output

    async def stream_json(self, *, system, user, schema, on_answer_text, max_tokens=1000):
        content = json.dumps(self.output)
        extractor = AnswerTextExtractor()
        for i in range(0, len(content), 6):
            text = extractor.feed(content[i:i + 6])
            if text:
                await on_answer_text(text)
            if self.fail and i > 20:
                raise LLMUnavailable("Local LLM is unreachable")
            await asyncio.sleep(0)
        return self.output


def make_request(app, body: dict) -> Request:
    scope = {"type": "http", "app": app, "method": "POST", "path": "/internal/v1/answers/stream",
             "headers": [(b"authorization", b"Bearer test-only-secret")]}
    return Request(scope)


class StreamingEndpointTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = create_app(Settings(service_token="test-only-secret"))
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()

    def use(self, rows, output, embedding=None, **llm):
        self.app.state.demo_answer_service = DemoAnswerService(
            embedding or FakeEmbedding(), FakeRepository(rows), StreamingLLM(output, **llm), candidates=20, top_k=4)

    async def stream(self, question="Quelle est la peine prévue ?", language="fr"):
        response = await self.client.post("/internal/v1/answers/stream", headers=TOKEN,
                                          json={"question": question, "jurisdictions": ["HT"], "language": language})
        return response, parse_sse(response.text)

    async def test_requires_the_service_token(self):
        self.use([passage("p", "4", corpus="PENAL_RAG")], {})
        response = await self.client.post("/internal/v1/answers/stream",
                                          json={"question": "Q ?", "jurisdictions": ["HT"], "language": "fr"})
        self.assertEqual(response.status_code, 401)

    async def test_streams_provisional_tokens_then_a_validated_complete_result(self):
        rows = [{**topic_passage(P_ID, "4", "Le vol est puni de prison."), "corpus_id": "PENAL_RAG"},
                {**topic_passage(Q_ID, "7", "Le sénateur est élu."), "corpus_id": "PENAL_RAG"}]
        self.use(rows, {"answer": "Le décret de 2020 prévoyait que le vol est puni [S1, S2].",
                        "used_sources": ["S1", "S2"], "insufficient_evidence": False}, embedding=GroundingEmbedding())
        response, events = await self.stream()
        self.assertEqual(response.headers["content-type"].split(";")[0], "text/event-stream")
        names = [name for name, _ in events]
        self.assertEqual(names[0], "start")
        self.assertEqual(names[-1], "complete")
        stages = [data["stage"] for name, data in events if name == "stage"]
        self.assertEqual(stages[:4], ["retrieving", "retrieved", "generating", "generated"])
        self.assertIn("validating_citations", stages)
        tokens = "".join(data["text"] for name, data in events if name == "token")
        self.assertEqual(tokens, "Le décret de 2020 prévoyait que le vol est puni [S1, S2].")
        self.assertLess(names.index("token"), names.index("complete"))
        final = events[-1][1]
        # Final result went through the full pipeline: renumbered marker, penal
        # framing and not_in_force warning are only in the complete event.
        self.assertIn(NOT_IN_FORCE_WARNING, final["warnings"])
        self.assertTrue(final["answer"].startswith("Selon le Code pénal de 2020"))
        self.assertIn("[1]", final["answer"])
        # Citation filter applied after generation: the unrelated passage is gone.
        self.assertEqual([c["source_id"] for c in final["citations"]], [P_ID])
        self.assertNotIn("[1, 2]", final["answer"])
        self.assertNotIn("Selon le Code pénal de 2020", tokens)

    async def test_abstention_completes_without_tokens(self):
        self.use([passage("p", "1")], {})
        _, events = await self.stream(question="Quelles sont les conditions du divorce en France ?")
        self.assertEqual([name for name, _ in events], ["start", "complete"])
        self.assertEqual(events[-1][1]["code"], "insufficient_evidence")

    async def test_generation_failure_ends_with_an_error_and_never_a_complete_answer(self):
        self.use([passage("p", "4", corpus="PENAL_RAG")],
                 {"answer": "Une réponse assez longue pour être coupée en plusieurs morceaux [S1].",
                  "used_sources": ["S1"], "insufficient_evidence": False}, fail=True)
        _, events = await self.stream()
        names = [name for name, _ in events]
        self.assertIn("token", names)
        self.assertEqual(names[-1], "error")
        self.assertNotIn("complete", names)
        self.assertEqual(events[-1][1]["code"], "llm_unavailable")

    async def test_client_disconnect_cancels_the_generation(self):
        started = asyncio.Event()
        cancelled = asyncio.Event()

        class SlowService:
            async def answer(self, request, *, on_event=None, use_cache=True):
                await on_event("stage", {"stage": "generating"})
                started.set()
                try:
                    await asyncio.sleep(30)
                except asyncio.CancelledError:
                    cancelled.set()
                    raise

        self.app.state.demo_answer_service = SlowService()
        body = AnswerRequest(question="Q ?", jurisdictions=["HT"], language="fr")
        response = await answer_stream(body, make_request(self.app, {}), "Bearer test-only-secret")
        iterator = response.body_iterator
        self.assertIn("event: start", await iterator.__anext__())
        self.assertIn("generating", await iterator.__anext__())
        await asyncio.wait_for(started.wait(), 1)
        await iterator.aclose()  # what Starlette does when the client disconnects
        await asyncio.wait_for(cancelled.wait(), 1)


if __name__ == "__main__":
    unittest.main()
