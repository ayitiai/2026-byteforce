import asyncio
import os
import unittest
from datetime import date
from types import SimpleNamespace
from unittest import mock

import anthropic

from app.claude.prompts import QUERY_UNDERSTANDING_CONTEXT, QUERY_UNDERSTANDING_PROMPT
from app.claude.query_understanding import ClaudeQueryUnderstanding, QueryAnalysis, sanitize
from app.claude.search_hints import add_understanding_hints
from app.demo.query_expansion import plan_search
from tests.test_demo_answer import FakeEmbedding, FakeLLM, FakeRepository, passage, run
from app.demo.answer import DemoAnswerService


def analysis(**overrides) -> QueryAnalysis:
    data = {
        "module": "query_understanding", "version": "1.0", "status": "success",
        "original_question": "model echo", "normalized_question": "Conditions pour être président ?",
        "language": {"detected": "fr", "confidence": 0.9},
        "intent": {"primary": "LEGAL_INFORMATION", "secondary": [], "confidence": 0.9},
        "jurisdiction": {"primary": "HT", "secondary": [], "explicitly_specified": False, "inference_basis": "contexte", "confidence": 0.7},
        "legal_domain": ["CONSTITUTIONAL_LAW"],
        "temporal_context": {"current_date": "1999-01-01", "facts_date": None, "reference_date": "", "requested_period": "", "temporal_analysis_required": False},
        "relevant_facts": {"facts_provided": [], "facts_inferred": [], "unknown_facts": []},
        "legal_issues": ["Conditions d'éligibilité"], "legal_concepts": ["éligibilité"], "ambiguities": [], "missing_information": [],
        "clarification": {"required": False, "question": None, "reason": None},
        "retrieval_preparation": {
            "search_required": True, "jurisdiction_filter": "HT", "temporal_filter": "",
            "primary_concepts": ["conditions d'éligibilité", "président de la République"], "secondary_concepts": [],
            "explicit_legal_references": [], "sub_questions": [],
        },
        "recommended_next_module": "retrieval_query_expansion",
    }
    for key, value in overrides.items():
        if isinstance(value, dict) and isinstance(data.get(key), dict):
            data[key] = {**data[key], **value}
        else:
            data[key] = value
    return QueryAnalysis.model_validate(data)


def fake_client(*results):
    """Each call returns the next result: an analysis, an exception, or a (stop_reason, parsed) pair."""
    calls = []

    async def parse(**kwargs):
        calls.append(kwargs)
        result = results[len(calls) - 1]
        if isinstance(result, Exception):
            raise result
        stop, parsed = result if isinstance(result, tuple) else ("end_turn", result)
        return SimpleNamespace(stop_reason=stop, parsed_output=parsed, model="claude-sonnet-5-5",
                               usage=SimpleNamespace(input_tokens=10, output_tokens=5))

    client = SimpleNamespace(beta=SimpleNamespace(messages=SimpleNamespace(parse=parse)))
    return client, calls


class FakeUnderstanding:
    model = "claude-test"

    def __init__(self, result, clarification_enabled=True):
        self.result = result
        self.clarification_enabled = clarification_enabled
        self.calls = []

    async def analyze(self, question, *, language, today=None):
        self.calls.append((question, language))
        return self.result


def service_with(understanding, rows, *outputs, embedding=None):
    return DemoAnswerService(embedding or FakeEmbedding(), FakeRepository(rows), FakeLLM(*outputs),
                             candidates=20, top_k=4, query_understanding=understanding)


ANSWER = {"answer": "Il faut avoir 35 ans [S1].", "used_sources": ["S1"], "insufficient_evidence": False}


class SanitizeTests(unittest.TestCase):
    def test_question_and_date_come_from_the_system(self):
        result = sanitize(analysis(), "Quel âge pour être président ?", "2026-12-07")
        self.assertEqual(result.original_question, "Quel âge pour être président ?")
        self.assertEqual(result.temporal_context.current_date, "2026-12-07")

    def test_keeps_only_legal_references_really_in_the_question(self):
        result = sanitize(analysis(retrieval_preparation={"explicit_legal_references": ["article 135", "article 149", "Constitution"]}),
                          "Que dit l'article 135 de la Constitution ?", "2026-12-07")
        self.assertEqual(result.retrieval_preparation.explicit_legal_references, ["article 135", "Constitution"])

    def test_a_clarification_without_a_question_is_not_required(self):
        result = sanitize(analysis(clarification={"required": True, "question": "  ", "reason": "x"}), "q", "2026-12-07")
        self.assertFalse(result.clarification.required)
        self.assertIsNone(result.clarification.question)

    def test_hints_are_deduplicated_and_capped(self):
        result = sanitize(analysis(retrieval_preparation={"sub_questions": ["A b c", "a B c", "d", "e", "f", "g"]}), "q", "2026-12-07")
        self.assertEqual(result.retrieval_preparation.sub_questions, ["A b c", "d", "e", "f"])


class ClaudeQueryUnderstandingTests(unittest.TestCase):
    def test_sends_the_team_prompt_cached_the_fallback_and_the_system_date(self):
        client, calls = fake_client(analysis())
        module = ClaudeQueryUnderstanding(client, effort="low", timeout_seconds=7)
        result = asyncio.run(module.analyze("Kondisyon pou vin prezidan ?", language="ht", today=date(2026, 12, 7)))
        self.assertIsNotNone(result)
        sent = calls[0]
        self.assertEqual(sent["model"], "claude-sonnet-5-5")
        self.assertEqual((sent["fallbacks"], sent["betas"]), ("default", ["server-side-fallback-2026-07-01"]))
        self.assertEqual(sent["output_config"], {"effort": "low"})
        self.assertIs(sent["output_format"], QueryAnalysis)
        self.assertEqual(sent["timeout"], 7)
        system = sent["system"][0]
        self.assertEqual(system["text"], f"{QUERY_UNDERSTANDING_PROMPT}\n\n{QUERY_UNDERSTANDING_CONTEXT}")
        self.assertEqual(system["cache_control"], {"type": "ephemeral"})
        user = sent["messages"][0]["content"]
        self.assertIn("USER QUESTION:\nKondisyon pou vin prezidan ?", user)
        self.assertIn("CURRENT DATE:\n2026-12-07", user)
        self.assertIn("USER LANGUAGE:\nht", user)
        self.assertEqual(result.temporal_context.current_date, "2026-12-07")

    def test_the_team_prompt_is_kept_word_for_word(self):
        self.assertTrue(QUERY_UNDERSTANDING_PROMPT.startswith("# JURIPREDICT AI — QUERY UNDERSTANDING ENGINE\n**Version : 1.0**"))
        self.assertIn("Ne fabrique jamais de références législatives.", QUERY_UNDERSTANDING_PROMPT)
        self.assertTrue(QUERY_UNDERSTANDING_PROMPT.endswith("PAR LE MOTEUR RAG DE JURIPREDICT AI.**"))

    def test_returns_none_on_errors_refusals_truncation_and_error_status(self):
        error = anthropic.APIConnectionError(request=mock.Mock())
        client, _ = fake_client(error, ("refusal", None), ("max_tokens", analysis()), analysis(status="error"), ValueError("bad json"))
        module = ClaudeQueryUnderstanding(client)
        for _ in range(5):
            self.assertIsNone(asyncio.run(module.analyze("Question ?", language="fr")))

    def test_an_empty_question_is_not_sent(self):
        client, calls = fake_client()
        self.assertIsNone(asyncio.run(ClaudeQueryUnderstanding(client).analyze("  ", language="fr")))
        self.assertEqual(calls, [])

    def test_from_env_is_off_unless_enabled_with_a_key(self):
        with mock.patch.dict(os.environ, {"AI_ENGINE_QUERY_UNDERSTANDING": "", "ANTHROPIC_API_KEY": "k"}):
            self.assertIsNone(ClaudeQueryUnderstanding.from_env())
        with mock.patch.dict(os.environ, {"AI_ENGINE_QUERY_UNDERSTANDING": "claude", "ANTHROPIC_API_KEY": ""}):
            self.assertIsNone(ClaudeQueryUnderstanding.from_env())
        with mock.patch.dict(os.environ, {"AI_ENGINE_QUERY_UNDERSTANDING": "claude", "ANTHROPIC_API_KEY": "k",
                                          "AI_ENGINE_CLAUDE_MODEL": "claude-opus-5-5", "AI_ENGINE_QUERY_CLARIFICATION": "false"}):
            module = ClaudeQueryUnderstanding.from_env()
        self.assertEqual(module.model, "claude-opus-5-5")
        self.assertFalse(module.clarification_enabled)


class SearchHintTests(unittest.TestCase):
    def test_adds_references_concepts_and_issue_facets_after_the_question(self):
        question = "Quelles sont les conditions pour être président ?"
        plan = plan_search(question)
        first = list(plan.queries)
        result = sanitize(analysis(retrieval_preparation={
            "explicit_legal_references": [], "sub_questions": ["Conditions d'âge", "Conditions de nationalité"]}), question, "2026-12-07")
        add_understanding_hints(plan, result, question)
        self.assertEqual(plan.queries[:len(first)], first)
        self.assertIn("conditions d'éligibilité président de la République", plan.queries)
        self.assertIn("Conditions d'âge", plan.queries)
        self.assertEqual(len(plan.facet_indexes), 2)

    def test_does_not_add_facets_when_the_question_already_has_explicit_parts(self):
        question = "Quelles sont les conditions pour être président, et quelle est la durée du mandat ?"
        plan = plan_search(question)
        facets = list(plan.facet_indexes)
        add_understanding_hints(plan, sanitize(analysis(retrieval_preparation={"sub_questions": ["a b c", "d e f"]}), question, "x"), question)
        self.assertEqual(plan.facet_indexes, facets)


class PipelineTests(unittest.TestCase):
    def test_asks_the_clarification_question_instead_of_guessing(self):
        understanding = FakeUnderstanding(analysis(clarification={"required": True, "question": "De quel texte parlez-vous ?", "reason": "Article sans loi"}))
        llm_outputs = []
        svc = service_with(understanding, [passage("a", "135")], *llm_outputs)
        result = run(svc, question="Que dit l'article 12 ?")
        self.assertEqual((result["status"], result["code"], result["answer"]), ("partial", "clarification_required", "De quel texte parlez-vous ?"))
        self.assertEqual(result["citations"], [])
        self.assertEqual(result["limitations"], ["Article sans loi"])

    def test_clarification_can_be_turned_off(self):
        understanding = FakeUnderstanding(analysis(clarification={"required": True, "question": "Précisez ?", "reason": None}), clarification_enabled=False)
        result = run(service_with(understanding, [passage("a", "135")], ANSWER), question="Conditions président ?")
        self.assertEqual(result["status"], "success")

    def test_abstains_when_the_user_names_another_country(self):
        understanding = FakeUnderstanding(analysis(jurisdiction={"primary": "DO", "explicitly_specified": True}))
        result = run(service_with(understanding, [passage("a", "135")]), question="Conditions du divorce à Saint-Domingue ?")
        self.assertEqual((result["status"], result["code"]), ("partial", "insufficient_evidence"))

    def test_an_inferred_foreign_jurisdiction_does_not_abstain(self):
        understanding = FakeUnderstanding(analysis(jurisdiction={"primary": "FR", "explicitly_specified": False}))
        result = run(service_with(understanding, [passage("a", "135")], ANSWER), question="Conditions président ?")
        self.assertEqual(result["status"], "success")

    def test_search_uses_the_hints_and_the_answer_still_comes_from_the_rag(self):
        embedding = FakeEmbedding()
        understanding = FakeUnderstanding(analysis())
        result = run(service_with(understanding, [passage("a", "135")], ANSWER, embedding=embedding), question="Conditions président ?")
        self.assertEqual(result["status"], "success")
        self.assertIn("conditions d'éligibilité président de la République", embedding.texts)
        self.assertEqual(understanding.calls, [("Conditions président ?", "fr")])

    def test_runs_unchanged_when_the_analysis_fails(self):
        embedding = FakeEmbedding()
        result = run(service_with(FakeUnderstanding(None), [passage("a", "135")], ANSWER, embedding=embedding), question="Conditions président ?")
        self.assertEqual(result["status"], "success")
        self.assertEqual(embedding.texts, ["Conditions président ?"])

    def test_settings_report_the_model(self):
        self.assertEqual(service_with(FakeUnderstanding(None), []).settings["query_understanding"], "claude-test")
        self.assertEqual(service_with(None, []).settings["query_understanding"], "off")


if __name__ == "__main__":
    unittest.main()
