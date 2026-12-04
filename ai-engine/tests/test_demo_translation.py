import asyncio
import json
import os
import unittest
from unittest import mock

import httpx

from app.demo.translation import OpenAITranslator
from tests.test_demo_answer import FakeLLM, passage, run, service


def completion(text, finish="stop"):
    return {"choices": [{"finish_reason": finish, "message": {"content": json.dumps({"translation": text})}}]}


class TranslatorTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.original = httpx.AsyncClient
        self.requests = []

    def tearDown(self):
        httpx.AsyncClient = self.original

    def respond(self, status, body):
        def handler(request):
            self.requests.append(request)
            return httpx.Response(status, json=body)
        original = self.original
        httpx.AsyncClient = lambda *a, **k: original(transport=httpx.MockTransport(handler))

    async def test_translates_with_a_strict_schema_and_no_storage(self):
        self.respond(200, completion("Ki laj pou vin prezidan ?"))
        result = await OpenAITranslator("sk-test", "gpt-test").to_creole("Quel âge faut-il avoir ?")
        self.assertEqual(result, "Ki laj pou vin prezidan ?")
        request = self.requests[0]
        self.assertEqual(str(request.url), "https://api.openai.com/v1/chat/completions")
        self.assertEqual(request.headers["authorization"], "Bearer sk-test")
        payload = json.loads(request.content)
        self.assertEqual((payload["model"], payload["store"]), ("gpt-test", False))
        self.assertEqual(payload["response_format"]["type"], "json_schema")
        self.assertNotIn("sk-test", request.content.decode())

    async def test_failures_return_none(self):
        for status, body in ((401, {"error": {}}), (429, {"error": {}}), (200, completion("x", finish="length")), (200, {"oops": 1})):
            self.respond(status, body)
            self.assertIsNone(await OpenAITranslator("sk-test").to_french("Kesyon"), (status, body))

    def test_disabled_without_a_key(self):
        with mock.patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
            self.assertIsNone(OpenAITranslator.from_env())


class FakeTranslator:
    model = "gpt-test"

    def __init__(self, creole):
        self.creole = creole
        self.calls = []

    async def to_french(self, text):
        self.calls.append(("fr", text))
        return "Quelles sont les conditions pour être Président ?"

    async def to_creole(self, text):
        self.calls.append(("ht", text))
        return self.creole


class CreoleFlowTests(unittest.TestCase):
    OUTPUT = {"answer": "Il faut avoir 35 ans [S1].", "used_sources": ["S1"], "insufficient_evidence": False}

    def test_local_model_writes_french_and_the_answer_is_translated(self):
        translator = FakeTranslator("Fòk ou gen 35 an [1].")
        svc = service([passage("a", "135")], dict(self.OUTPUT))
        svc._translator = translator
        result = run(svc, question="Ki kondisyon pou vin prezidan ?", language="ht")
        self.assertIn("Langue de la réponse : français", svc._llm.calls[0])
        self.assertEqual(translator.calls[0][0], "fr")
        self.assertEqual(result["answer"], "Fòk ou gen 35 an [1].")
        warning = next(w for w in result["warnings"] if w["type"] == "machine_translation")
        self.assertIn("OpenAI", warning["message"])

    def test_an_unfaithful_translation_falls_back_to_the_local_model(self):
        # The external translation lost the number: rejected, then the local model translates.
        translator = FakeTranslator("Fòk ou gen trannsenk an [1].")
        svc = service([passage("a", "135")], dict(self.OUTPUT), {"kreyol": "Fòk ou gen 35 an [1]."})
        svc._translator = translator
        result = run(svc, question="Ki kondisyon pou vin prezidan ?", language="ht")
        self.assertEqual(result["answer"], "Fòk ou gen 35 an [1].")
        warning = next(w for w in result["warnings"] if w["type"] == "machine_translation")
        self.assertNotIn("OpenAI", warning["message"])

    def test_without_local_translation_the_french_answer_is_shown_with_a_warning(self):
        # External translation unavailable (no credit) and local translation off:
        # no slow, unreliable local translation; the French answer is kept, flagged.
        translator = FakeTranslator(None)
        svc = service([passage("a", "135")], dict(self.OUTPUT), {"kreyol": "Fòk ou gen 35 an [1]."})
        svc._translator = translator
        svc._local_creole_translation = False
        result = run(svc, question="Ki kondisyon pou vin prezidan ?", language="ht")
        self.assertEqual(result["answer"], "Il faut avoir 35 ans [1].")
        self.assertIn("language_fallback", [w["type"] for w in result["warnings"]])
        self.assertEqual(len(svc._llm.calls), 1)  # the answer only: no local translation call
        self.assertEqual(svc.settings["creole_translation"], "gpt-test")


if __name__ == "__main__":
    unittest.main()
