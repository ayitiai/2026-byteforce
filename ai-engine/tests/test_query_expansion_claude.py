import asyncio
import os
import unittest
from datetime import date
from unittest import mock

import anthropic

from app.claude.prompts import QUERY_EXPANSION_CONTEXT, QUERY_EXPANSION_PROMPT
from app.claude.query_expansion import ClaudeQueryExpansion, QueryExpansion, sanitize
from app.claude.search_hints import add_expansion_queries
from app.demo.answer import DemoAnswerService
from app.demo.query_expansion import plan_search
from tests.test_demo_answer import FakeEmbedding, FakeLLM, FakeRepository, passage, run
from tests.test_query_understanding import ANSWER, FakeUnderstanding, analysis, fake_client


def query(text, query_type="SEMANTIC_QUERY", priority="high"):
    return {"query_id": "Q", "query": text, "query_type": query_type, "language": "fr",
            "search_target": ["lexical", "semantic"], "priority": priority, "purpose": "test"}


def expansion(queries, **overrides) -> QueryExpansion:
    data = {
        "module": "retrieval_query_expansion", "version": "1.0", "status": "success", "original_query": "echo",
        "language": {"original": "fr", "additional_languages": []}, "search_objective": "conditions",
        "legal_concepts": {"primary": [], "secondary": [], "related": [], "excluded": []},
        "search_queries": queries, "subquestions": [],
        "legal_references": {"explicit_references": [], "unverified_references": []},
        "search_filters": {"jurisdiction": "FR", "legal_domains": [], "document_types": [], "reference_date": "",
                           "temporal_scope": "", "proposed_status_filters": ["include_unverified"]},
        "quality_control": {"semantic_coverage": "high", "lexical_coverage": "high", "multilingual_coverage": "low",
                            "duplicate_queries_detected": False, "potential_ambiguities": [], "warnings": []},
        "retrieval_configuration": {"use_lexical_search": True, "use_semantic_search": True, "use_rrf": True,
                                    "embedding_model": "configured_by_backend", "top_k": None},
        "recommended_next_module": "hybrid_retrieval",
        **overrides,
    }
    return QueryExpansion.model_validate(data)


class FakeExpansion:
    model = "claude-expansion"

    def __init__(self, result):
        self.result = result
        self.calls = []

    async def expand(self, question, *, language, analysis=None, corpora=None, today=None):
        self.calls.append((question, language, analysis))
        return self.result


class SanitizeTests(unittest.TestCase):
    def test_drops_original_queries_invented_numbers_and_duplicates(self):
        question = "Quel âge faut-il avoir pour être président selon l'article 135 ?"
        result = sanitize(expansion([
            query(question, "ORIGINAL_QUERY"),
            query("conditions d'éligibilité président âge 35 ans"),
            query("article 135 Constitution éligibilité"),
            query("ARTICLE 135   constitution éligibilité", "LEXICAL_QUERY"),
            query("article 149 vacance présidence"),
        ]), question)
        self.assertEqual([q.query for q in result.search_queries],
                         ["article 135 Constitution éligibilité"])
        self.assertEqual(result.original_query, question)

    def test_caps_the_number_and_length_of_queries(self):
        result = sanitize(expansion([query(f"requête {chr(97 + i)} " + "x" * 400) for i in range(9)]), "q")
        self.assertEqual(len(result.search_queries), 6)
        self.assertTrue(all(len(q.query) <= 300 for q in result.search_queries))


class ExpandTests(unittest.TestCase):
    def test_sends_the_team_prompt_the_analysis_and_the_corpus(self):
        client, calls = fake_client(expansion([query("éligibilité président de la République")]))
        module = ClaudeQueryExpansion(client, effort="low", timeout_seconds=9)
        result = asyncio.run(module.expand("Kondisyon pou vin prezidan ?", language="ht", analysis=analysis(),
                                           corpora=["CONSTITUTIONAL_RAG"], today=date(2026, 12, 7)))
        self.assertEqual([q.query for q in result.search_queries], ["éligibilité président de la République"])
        sent = calls[0]
        self.assertEqual(sent["system"][0]["text"], f"{QUERY_EXPANSION_PROMPT}\n\n{QUERY_EXPANSION_CONTEXT}")
        self.assertEqual(sent["system"][0]["cache_control"], {"type": "ephemeral"})
        self.assertIs(sent["output_format"], QueryExpansion)
        self.assertEqual((sent["fallbacks"], sent["timeout"], sent["output_config"]), ("default", 9, {"effort": "low"}))
        user = sent["messages"][0]["content"]
        self.assertIn('"module":"query_understanding"', user)
        self.assertIn("CONSTITUTIONAL_RAG", user)
        self.assertIn("CURRENT DATE:\n2026-12-07", user)

    def test_the_team_prompt_is_kept_word_for_word(self):
        self.assertTrue(QUERY_EXPANSION_PROMPT.startswith("# JURIPREDICT AI — RETRIEVAL QUERY EXPANSION ENGINE\n\n**Version : 1.0**"))
        self.assertIn("Ne désactive jamais le filtre `rag_eligible`.", QUERY_EXPANSION_PROMPT)
        self.assertTrue(QUERY_EXPANSION_PROMPT.endswith("**FIN DU PROMPT — JURIPREDICT AI**"))

    def test_returns_none_on_failures(self):
        client, _ = fake_client(anthropic.APIConnectionError(request=mock.Mock()), ("refusal", None),
                                expansion([], status="error"), ValueError("bad"))
        module = ClaudeQueryExpansion(client)
        for _ in range(4):
            self.assertIsNone(asyncio.run(module.expand("Question ?", language="fr")))

    def test_from_env_is_off_unless_enabled_with_a_key(self):
        with mock.patch.dict(os.environ, {"AI_ENGINE_QUERY_EXPANSION": "", "ANTHROPIC_API_KEY": "k"}):
            self.assertIsNone(ClaudeQueryExpansion.from_env())
        with mock.patch.dict(os.environ, {"AI_ENGINE_QUERY_EXPANSION": "claude", "ANTHROPIC_API_KEY": ""}):
            self.assertIsNone(ClaudeQueryExpansion.from_env())
        with mock.patch.dict(os.environ, {"AI_ENGINE_QUERY_EXPANSION": "claude", "ANTHROPIC_API_KEY": "k"}):
            self.assertEqual(ClaudeQueryExpansion.from_env().model, "claude-sonnet-5-5")


class PlanTests(unittest.TestCase):
    def test_adds_queries_after_the_question_by_priority_with_subquestion_facets(self):
        question = "Quelles sont les conditions pour être président ?"
        plan = plan_search(question)
        first = list(plan.queries)
        add_expansion_queries(plan, expansion([
            query("éligibilité", "CONCEPT_QUERY", "low"),
            query("condition d'âge du président", "SUBQUESTION_QUERY", "medium"),
            query("conditions d'éligibilité à la présidence", "SEMANTIC_QUERY", "high"),
        ]), question)
        self.assertEqual(plan.queries[:len(first)], first)
        self.assertEqual(plan.queries[len(first):], ["conditions d'éligibilité à la présidence", "condition d'âge du président", "éligibilité"])
        self.assertEqual(plan.weights[len(first):], [0.8, 0.75, 0.5])
        self.assertEqual(plan.facet_indexes, [len(first) + 1])

    def test_never_exceeds_eight_queries(self):
        plan = plan_search("Question simple ?")
        add_expansion_queries(plan, expansion([query(f"requête {i}") for i in range(12)]), "Question simple ?")
        self.assertLessEqual(len(plan.queries), 8)


class PipelineTests(unittest.TestCase):
    def test_expansion_queries_are_searched_and_replace_the_understanding_hints(self):
        embedding = FakeEmbedding()
        exp = FakeExpansion(sanitize(expansion([query("conditions d'éligibilité à la présidence")]), "Conditions président ?"))
        understanding = FakeUnderstanding(analysis())
        svc = DemoAnswerService(embedding, FakeRepository([passage("a", "135")]), FakeLLM(ANSWER), candidates=20, top_k=4,
                                query_understanding=understanding, query_expansion=exp)
        result = run(svc, question="Conditions président ?")
        self.assertEqual(result["status"], "success")
        self.assertIn("conditions d'éligibilité à la présidence", embedding.texts)
        self.assertNotIn("conditions d'éligibilité président de la République", embedding.texts)
        self.assertIsNotNone(exp.calls[0][2])

    def test_falls_back_to_the_understanding_hints_when_the_expansion_fails(self):
        embedding = FakeEmbedding()
        svc = DemoAnswerService(embedding, FakeRepository([passage("a", "135")]), FakeLLM(ANSWER), candidates=20, top_k=4,
                                query_understanding=FakeUnderstanding(analysis()), query_expansion=FakeExpansion(None))
        run(svc, question="Conditions président ?")
        self.assertIn("conditions d'éligibilité président de la République", embedding.texts)

    def test_settings_report_the_model(self):
        svc = DemoAnswerService(FakeEmbedding(), FakeRepository([]), FakeLLM(), candidates=20, top_k=4, query_expansion=FakeExpansion(None))
        self.assertEqual(svc.settings["query_expansion"], "claude-expansion")


if __name__ == "__main__":
    unittest.main()
