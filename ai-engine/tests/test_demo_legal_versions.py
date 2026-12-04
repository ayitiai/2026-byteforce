"""Version selection: 1987 Constitution vs the 2011 amendment, and penal law over time."""

import asyncio
import unittest
from datetime import date

from app.demo.constitution_versions import AMENDMENT_SOURCE_KEY, amendment_classes, select_versions, wants_original_1987
from app.demo.legal_time import PENAL_LIFECYCLE, penal_applicability_refusal, temporal_intent
from tests.test_demo_answer import FakeLLM, FakeRepository, passage, run, service

ANSWER = {"answer": "Réponse [S1].", "used_sources": ["S1"], "insufficient_evidence": False}


def amended(chunk_id, article):
    return {**passage(chunk_id, article), "source_key": AMENDMENT_SOURCE_KEY,
            "document_title": "Constitution de 1987 amendée — texte consolidé dérivé", "content": "Texte de 2012."}


class VersionRepository(FakeRepository):
    def __init__(self, rows, amended_rows):
        super().__init__(rows)
        self.amended_rows = amended_rows

    async def source_articles(self, source_key, numbers):
        assert source_key == AMENDMENT_SOURCE_KEY
        return {r["article_number"]: r for r in self.amended_rows if r["article_number"] in numbers}


class AmendmentMappingTests(unittest.TestCase):
    def test_mapping_covers_the_whole_amendment_not_only_135_and_137(self):
        classes = amendment_classes()
        for article in ("135", "137", "149", "1", "32-1", "267-3"):
            self.assertIn(article, classes["AMENDED"], article)
        for article in ("13", "16-1", "29-1", "183", "297"):
            self.assertIn(article, classes["REPEALED"], article)
        for article in ("190bis", "134bis", "11-1", "295-1"):
            self.assertIn(article, classes["ADDED"], article)
        self.assertNotIn("1-1", classes["AMENDED"] | classes["REPEALED"])


class ConstitutionVersionTests(unittest.TestCase):
    def test_current_question_gets_the_2012_wording_at_the_same_rank(self):
        rows = [passage("old135", "135"), passage("cap", "1-1")]
        selected, repealed = select_versions(rows, "Conditions pour être Président ?", {"135": amended("new135", "135")})
        self.assertEqual([p["chunk_id"] for p in selected], ["new135", "cap"])
        self.assertEqual(repealed, [])

    def test_original_1987_question_keeps_the_1987_text_only(self):
        rows = [passage("old135", "135"), amended("new137", "137")]
        question = "Que disait la version originale de 1987 de l'article 135 ?"
        self.assertTrue(wants_original_1987(question))
        selected, _ = select_versions(rows, question, {"135": amended("new135", "135")})
        self.assertEqual([p["chunk_id"] for p in selected], ["old135"])

    def test_repealed_1987_articles_are_not_used_as_current_law(self):
        selected, repealed = select_versions([passage("old13", "13"), passage("cap", "1-1")], "Nationalité ?", {})
        self.assertEqual([p["chunk_id"] for p in selected], ["cap"])
        self.assertEqual(repealed, ["13"])

    def test_answers_cite_the_2012_text_with_its_status(self):
        svc = service([passage("old137", "137")], dict(ANSWER))
        svc._repository = VersionRepository([passage("old137", "137")], [amended("new137", "137")])
        svc._constitution_amendment = True
        result = run(svc, question="Qui choisit le Premier ministre ?")
        self.assertEqual([c["source_id"] for c in result["citations"]], ["new137"])
        types = {w["type"] for w in result["warnings"]}
        self.assertIn("consolidated_derived_text", types)
        self.assertNotIn("amended_article", types)
        self.assertIn("Texte de 2012.", svc._llm.calls[0])
        self.assertNotIn("Texte de l'article.", svc._llm.calls[0])

    def test_historical_answers_flag_the_1987_wording(self):
        svc = service([passage("old137", "137")], dict(ANSWER))
        svc._repository = VersionRepository([passage("old137", "137")], [amended("new137", "137")])
        svc._constitution_amendment = True
        result = run(svc, question="Que prévoyait le texte original de 1987 sur le choix du Premier ministre ?")
        self.assertEqual([c["source_id"] for c in result["citations"]], ["old137"])
        self.assertIn("amended_article", {w["type"] for w in result["warnings"]})


class AmendmentSwitchTests(unittest.TestCase):
    def test_derived_amendment_is_off_by_default_and_excluded_from_search(self):
        seen = {}

        class Recording(FakeRepository):
            async def hybrid_search(self, question, vector, corpora, *, candidates, top_k, exclude_sources=None, exclude_chunk_ids=None):
                seen["excluded"] = exclude_sources
                return await super().hybrid_search(question, vector, corpora, candidates=candidates, top_k=top_k)

        svc = service([passage("old137", "137")], dict(ANSWER))
        svc._repository = Recording([passage("old137", "137")])
        result = run(svc, question="Qui choisit le Premier ministre ?")
        self.assertEqual(seen["excluded"], [AMENDMENT_SOURCE_KEY])
        self.assertEqual([c["source_id"] for c in result["citations"]], ["old137"])
        # The 1987 wording of an amended article is flagged as not current.
        self.assertIn("amended_article", {w["type"] for w in result["warnings"]})


class PenalTimeTests(unittest.TestCase):
    TODAY = date(2026, 12, 3)

    def test_temporal_intent(self):
        cases = {
            "Quelle est la loi pénale actuellement applicable au vol ?": "current",
            "Quel sera le nouveau Code pénal en 2027 ?": "future",
            "Quelle règle s'appliquait en 2024 pour le vol ?": "past",
            "Quelles peines pour le vol ?": "unspecified",
            "Ki lwa penal ki aplike kounye a pou vòl ?": "current",
        }
        for question, expected in cases.items():
            self.assertEqual(temporal_intent(question, self.TODAY)[0], expected, question)

    def test_future_law_is_never_activated_by_the_calendar(self):
        # After the scheduled date, still no answer on applicable law from the 2020 text.
        self.assertFalse(PENAL_LIFECYCLE["activation_authorized"])
        intent, year = temporal_intent("Quelle peine s'applique actuellement au vol ?", date(2027, 3, 1))
        self.assertIsNotNone(penal_applicability_refusal(intent, year))
        self.assertEqual(PENAL_LIFECYCLE["revised_version_status"], "REVISED_2025_OFFICIAL_TEXT_NOT_OBTAINED")

    def test_current_and_past_penal_questions_abstain_without_calling_the_model(self):
        for question in ("Quelle est la peine actuellement applicable pour le vol ?", "Quelle peine pour le vol en 2024 ?"):
            svc = service([passage("p", "300", corpus="PENAL_RAG")], dict(ANSWER))
            result = run(svc, question=question)
            self.assertEqual(result["code"], "insufficient_evidence", question)
            self.assertEqual(svc._llm.calls, [])
            self.assertIn("applicable_law_not_indexed", {w["type"] for w in result["warnings"]})
            self.assertIn("1835", result["limitations"][0])

    def test_future_code_questions_use_the_2020_text_with_the_missing_revision_warning(self):
        svc = service([passage("p", "300", corpus="PENAL_RAG")], dict(ANSWER))
        result = run(svc, question="Quelle peine le nouveau Code pénal prévoit-il pour le vol ?")
        types = {w["type"] for w in result["warnings"]}
        self.assertTrue({"not_in_force", "future_law_version"} <= types)
        self.assertTrue(result["answer"].startswith("Selon le Code pénal de 2020"))

    def test_unspecified_penal_questions_keep_the_not_in_force_framing(self):
        svc = service([passage("p", "3", corpus="PENAL_RAG")], dict(ANSWER))
        result = run(svc, question="Peut-on être puni pour un crime non défini par la loi ?")
        self.assertEqual(result["code"] if "code" in result else None, None)
        self.assertIn("not_in_force", {w["type"] for w in result["warnings"]})

    def test_constitutional_questions_are_not_blocked_by_temporal_cues(self):
        svc = service([passage("cap", "1-1")], dict(ANSWER))
        result = run(svc, question="Quelle est actuellement la capitale selon la Constitution ?")
        self.assertNotIn("applicable_law_not_indexed", {w["type"] for w in result["warnings"]})
        self.assertEqual(len(svc._llm.calls), 1)



class CacheScopeTests(unittest.TestCase):
    def test_cached_answers_are_per_user_and_do_not_reveal_when_they_were_asked(self):
        svc = service([passage("cap", "1-1")], dict(ANSWER), dict(ANSWER), dict(ANSWER))
        alice, bob = "a" * 64, "b" * 64
        run(svc, question="Quelle est la capitale ?", cache_scope=alice)
        again = run(svc, question="Quelle est la capitale ?", cache_scope=alice)
        cached = [w for w in again["warnings"] if w["type"] == "cached_answer"]
        self.assertEqual(len(cached), 1)
        self.assertNotRegex(cached[0]["message"], r"\d+\s*min")
        other = run(svc, question="Quelle est la capitale ?", cache_scope=bob)
        self.assertNotIn("cached_answer", {w["type"] for w in other["warnings"]})
        self.assertEqual(len(svc._llm.calls), 2)  # Alice once, Bob once


if __name__ == "__main__":
    unittest.main()
