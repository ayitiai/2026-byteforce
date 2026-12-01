import asyncio
import unittest

from app.contracts.internal import AnswerRequest
from app.demo.answer import DEMO_WARNING, DemoAnswerService
from app.demo.llm import LLMUnavailable


def passage(chunk_id, article, corpus="CONSTITUTIONAL_RAG"):
    return {
        "chunk_id": chunk_id, "document_id": "doc", "document_title": "Constitution 1987", "corpus_id": corpus,
        "article_number": article, "article_label": f"Article {article}" if article else "Article non identifié",
        "page_start": 1, "page_end": 1, "content": "Texte de l'article.", "rrf_score": 0.03,
        "applicability_note": "Applicabilité non vérifiée.",
    }


class FakeEmbedding:
    async def embed_query(self, text):
        self.text = text
        return [0.0] * 384


class FakeRepository:
    def __init__(self, rows):
        self.rows = rows

    async def hybrid_search(self, question, vector, corpora, *, candidates, top_k):
        self.question = question
        return self.rows[:top_k]


class FakeLLM:
    model = "fake"

    def __init__(self, *outputs):
        self.outputs = list(outputs)
        self.calls = []

    async def generate_json(self, *, system, user, schema, max_tokens=1000):
        self.calls.append(user)
        return self.outputs.pop(0)


def run(service, **fields):
    request = AnswerRequest(question=fields.pop("question", "Question ?"), jurisdictions=["HT"], language=fields.pop("language", "fr"), **fields)
    return asyncio.run(service.answer(request))


def service(rows, *outputs, embedding=None):
    return DemoAnswerService(embedding or FakeEmbedding(), FakeRepository(rows), FakeLLM(*outputs), candidates=20, top_k=4)


class DemoAnswerTests(unittest.TestCase):
    def test_abstains_without_retrieved_passages(self):
        result = run(service([]))
        self.assertEqual((result["status"], result["code"], result["citations"]), ("partial", "insufficient_evidence", []))
        self.assertIn(DEMO_WARNING, result["warnings"])

    def test_abstains_when_the_model_reports_insufficient_evidence(self):
        result = run(service([passage("a", "1")], {"answer": "Pas assez d'éléments.", "used_sources": [], "insufficient_evidence": True}))
        self.assertEqual(result["code"], "insufficient_evidence")
        self.assertEqual(result["citations"], [])

    def test_discards_an_answer_that_cites_no_provided_source(self):
        result = run(service([passage("a", "1")], {"answer": "Réponse libre.", "used_sources": ["S9"], "insufficient_evidence": False}))
        self.assertEqual(result["code"], "insufficient_evidence")

    def test_maps_cited_sources_to_chunk_ids_and_renumbers_grouped_markers(self):
        rows = [passage("a", "134"), passage("b", "135")]
        result = run(service(rows, {"answer": "Condition [S2]. Mandat [S1, S2].", "used_sources": ["S2", "S1"], "insufficient_evidence": False}))
        self.assertEqual(result["status"], "success")
        self.assertEqual([c["source_id"] for c in result["citations"]], ["b", "a"])
        self.assertEqual(result["answer"], "Condition [1]. Mandat [2, 1].")
        self.assertIn(DEMO_WARNING, result["warnings"])
        self.assertIn("Applicabilité non vérifiée.", result["limitations"])

    def test_flags_articles_mentioned_but_not_cited(self):
        result = run(service([passage("a", "135")], {"answer": "Selon l'article 999 [S1].", "used_sources": ["S1"], "insufficient_evidence": False}))
        self.assertEqual(result["status"], "partial")
        self.assertTrue(any(w["type"] == "unsupported_reference" and "999" in w["message"] for w in result["warnings"] if isinstance(w, dict)))

    def test_removes_references_to_nonexistent_sources(self):
        result = run(service([passage("a", "135")], {"answer": "Texte [S1] et [S7].", "used_sources": ["S1"], "insufficient_evidence": False}))
        self.assertEqual(result["answer"], "Texte [1] et .")
        self.assertTrue(any(w["type"] == "invalid_source_reference" for w in result["warnings"] if isinstance(w, dict)))

    def test_abstains_on_an_explicit_foreign_jurisdiction_without_calling_the_model(self):
        svc = service([passage("a", "135")])
        result = run(svc, question="Quelle est la procédure de divorce en France ?")
        self.assertEqual(result["code"], "insufficient_evidence")
        self.assertIn("droit haïtien", result["limitations"][0])
        self.assertEqual(svc._llm.calls, [])

    def test_french_answer_to_a_creole_question_is_translated_with_a_warning(self):
        svc = service([passage("a", "135")], {"french": "Conditions pour être Président ?"},
                      {"answer": "Il doit être âgé de 35 ans et il doit être haïtien [S1].", "used_sources": ["S1"], "insufficient_evidence": False},
                      {"kreyol": "Li dwe gen 35 an epi li dwe ayisyen [1]."})
        result = run(svc, question="Ki kondisyon pou yon moun vin Prezidan ?", language="ht")
        self.assertEqual(result["answer"], "Li dwe gen 35 an epi li dwe ayisyen [1].")
        self.assertIn("machine_translation", [w["type"] for w in result["warnings"] if isinstance(w, dict)])

    def test_translation_that_changes_numbers_or_markers_is_rejected(self):
        svc = service([passage("a", "135")], {"french": "Conditions ?"},
                      {"answer": "Il doit être âgé de 35 ans et il doit être haïtien [S1].", "used_sources": ["S1"], "insufficient_evidence": False},
                      {"kreyol": "Li dwe gen 40 an epi li dwe ayisyen [1]."})
        result = run(svc, question="Ki kondisyon ?", language="ht")
        self.assertEqual(result["answer"], "Il doit être âgé de 35 ans et il doit être haïtien [1].")
        self.assertIn("language_fallback", [w["type"] for w in result["warnings"] if isinstance(w, dict)])

    def test_failed_translation_keeps_the_grounded_french_answer(self):
        class FailingTranslationLLM(FakeLLM):
            async def generate_json(self, *, system, user, schema, max_tokens=1000):
                if "kreyol" in schema["properties"]:
                    raise LLMUnavailable("truncated")
                return await super().generate_json(system=system, user=user, schema=schema, max_tokens=max_tokens)

        llm = FailingTranslationLLM({"french": "Conditions ?"},
                                    {"answer": "Il doit être âgé de 35 ans [S1].", "used_sources": ["S1"], "insufficient_evidence": False})
        svc = DemoAnswerService(FakeEmbedding(), FakeRepository([passage("a", "135")]), llm, candidates=20, top_k=4)
        result = run(svc, question="Ki kondisyon ?", language="ht")
        self.assertEqual(result["status"], "success")
        self.assertEqual(result["answer"], "Il doit être âgé de 35 ans [1].")
        self.assertIn("language_fallback", [w["type"] for w in result["warnings"] if isinstance(w, dict)])

    def test_creole_answer_is_not_translated_again(self):
        svc = service([passage("a", "135")], {"french": "Conditions ?"},
                      {"answer": "Li dwe gen 35 an epi li pa dwe janm kondane [S1].", "used_sources": ["S1"], "insufficient_evidence": False})
        result = run(svc, question="Ki kondisyon ?", language="ht")
        self.assertEqual(len(svc._llm.calls), 2)
        self.assertNotIn("machine_translation", [w["type"] for w in result["warnings"] if isinstance(w, dict)])

    def test_creole_question_is_translated_for_retrieval_only(self):
        embedding = FakeEmbedding()
        svc = service([passage("a", "17")], {"french": "Quel âge faut-il pour voter ?"},
                      {"answer": "Fò w gen 18 an [S1].", "used_sources": ["S1"], "insufficient_evidence": False}, embedding=embedding)
        result = run(svc, question="Ki laj pou vote ?", language="ht")
        self.assertEqual(embedding.text, "Quel âge faut-il pour voter ?")
        self.assertEqual(result["language"], "ht")
        self.assertIn("créole haïtien", svc._llm.calls[1])


if __name__ == "__main__":
    unittest.main()
