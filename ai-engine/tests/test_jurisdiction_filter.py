"""Regression tests for the foreign-law abstention (architecture audit, defect A-1).

A nationality ("nationalité française"), the answer language ("en français")
or a foreigner as the subject ("un Américain") is not the jurisdiction asked
about. Only a foreign legal system ("le droit français") or a foreign place
for the facts ("divorcer en France") makes a question foreign law.
"""

import unittest

from app.demo.jurisdiction import asks_foreign_law, jurisdiction_signals
from tests.test_demo_answer import passage, run, service
from tests.test_query_understanding import ANSWER, FakeUnderstanding, analysis, service_with

ANSWER_OUTPUT = {"answer": "Selon l'article, la règle s'applique [S1].", "used_sources": ["S1"], "insufficient_evidence": False}
FOREIGN_LIMITATION = "La question vise le droit d'un autre pays"

# Haitian-law questions that mention a foreign country, nationality or language.
HAITIAN_LAW_QUESTIONS = {
    "nationality_fr": "Perd-on la nationalité haïtienne en acquérant la nationalité française ?",
    "nationality_ht": "Ekske yon Ayisyen pèdi nasyonalite li lè li pran nasyonalite dominikèn ?",
    "answer_language": "Explique-moi cet article en français.",
    "foreigner_subject": "Un Américain peut-il acheter un terrain en Haïti ?",
    "haitian_abroad": "Un Haïtien qui vit en France peut-il voter aux élections ?",
    "comparison": "Quelle différence entre le droit haïtien et le droit français sur la nationalité ?",
}

# Questions about foreign law only.
FOREIGN_LAW_QUESTIONS = {
    "legal_system_fr": "Que prévoit le droit français sur le divorce ?",
    "place_fr": "Quelle est la procédure de divorce en France ?",
    "place_ht": "Ki kondisyon pou yon moun divòse an Frans ?",
    "code_fr": "Que dit le Code civil français sur l'adoption ?",
    "legal_system_ht": "Kisa lalwa ameriken di sou imigrasyon ?",
    "place_city": "Conditions du divorce à Saint-Domingue ?",
}


def is_foreign_abstention(result: dict) -> bool:
    return result.get("code") == "insufficient_evidence" and FOREIGN_LIMITATION in result["limitations"][0]


class HaitianLawIsAnsweredTests(unittest.TestCase):
    def check(self, key: str) -> None:
        svc = service([passage("a", "13")], ANSWER_OUTPUT)
        result = run(svc, question=HAITIAN_LAW_QUESTIONS[key])
        self.assertFalse(is_foreign_abstention(result), result["limitations"])
        self.assertEqual(len(svc._llm.calls), 1)
        self.assertEqual(result["status"], "success")

    def test_french_nationality_is_not_a_jurisdiction(self):
        self.check("nationality_fr")

    def test_dominican_nationality_in_creole_is_not_a_jurisdiction(self):
        self.check("nationality_ht")

    def test_answer_language_is_not_a_jurisdiction(self):
        self.check("answer_language")

    def test_a_foreigner_as_subject_is_not_a_jurisdiction(self):
        self.check("foreigner_subject")

    def test_a_haitian_living_abroad_is_answered(self):
        self.check("haitian_abroad")

    def test_a_comparison_with_haitian_law_is_answered(self):
        self.check("comparison")


class ForeignLawIsRefusedTests(unittest.TestCase):
    def check(self, key: str) -> None:
        svc = service([passage("a", "13")], ANSWER_OUTPUT)
        result = run(svc, question=FOREIGN_LAW_QUESTIONS[key])
        self.assertTrue(is_foreign_abstention(result), result.get("limitations"))
        self.assertEqual(svc._llm.calls, [])

    def test_french_legal_system(self):
        self.check("legal_system_fr")

    def test_place_in_france(self):
        self.check("place_fr")

    def test_place_in_france_in_creole(self):
        self.check("place_ht")

    def test_french_civil_code(self):
        self.check("code_fr")

    def test_american_legal_system_in_creole(self):
        self.check("legal_system_ht")

    def test_foreign_city(self):
        self.check("place_city")


class JurisdictionSignalsTests(unittest.TestCase):
    def test_every_haitian_law_question_stays_in_scope(self):
        for key, question in HAITIAN_LAW_QUESTIONS.items():
            with self.subTest(key):
                self.assertFalse(asks_foreign_law(question))

    def test_every_foreign_law_question_is_detected(self):
        for key, question in FOREIGN_LAW_QUESTIONS.items():
            with self.subTest(key):
                self.assertTrue(asks_foreign_law(question))

    def test_language_nationality_and_subject_are_not_jurisdictions(self):
        for question in ("Réponds en français.", "Reponn an kreyòl.", "Eksplike an franse.",
                         "Quels sont les droits des Français en Haïti ?", "Un Dominicain peut-il travailler en Haïti ?",
                         "Comment un Canadien obtient-il un permis de séjour en Haïti ?",
                         "Kisa lalwa ayisyen di sou nasyonalite fransè ?"):
            with self.subTest(question):
                self.assertFalse(asks_foreign_law(question))

    def test_signals_are_reported_separately(self):
        signals = jurisdiction_signals("Un Haïtien qui vit en France peut-il voter ?")
        self.assertEqual((signals.foreign_place, signals.foreign_legal_system, signals.haitian_anchor), (True, False, True))
        signals = jurisdiction_signals("Que prévoit le droit français ?")
        self.assertEqual((signals.foreign_place, signals.foreign_legal_system, signals.haitian_anchor), (False, True, False))

    def test_more_foreign_law_phrasings(self):
        for question in ("Quelles sont les lois américaines sur l'immigration ?", "Comment se marier aux États-Unis ?",
                         "Ki jan pou m divòse Ozetazini ?", "Que dit la Constitution dominicaine sur la nationalité ?",
                         "Quel est le droit du travail canadien ?", "Comment divorcer au Québec ?"):
            with self.subTest(question):
                self.assertTrue(asks_foreign_law(question))


class QueryUnderstandingJurisdictionTests(unittest.TestCase):
    """The optional Claude analysis may mark a mentioned nationality as an explicit country."""

    def test_a_nationality_marked_explicit_by_the_analysis_is_still_answered(self):
        understanding = FakeUnderstanding(analysis(jurisdiction={"primary": "DO", "explicitly_specified": True}))
        result = run(service_with(understanding, [passage("a", "13")], ANSWER),
                     question=HAITIAN_LAW_QUESTIONS["nationality_ht"])
        self.assertFalse(is_foreign_abstention(result), result["limitations"])

    def test_an_explicit_foreign_place_from_the_analysis_still_abstains(self):
        understanding = FakeUnderstanding(analysis(jurisdiction={"primary": "DO", "explicitly_specified": True}))
        result = run(service_with(understanding, [passage("a", "13")]), question="Conditions du divorce à Saint-Domingue ?")
        self.assertTrue(is_foreign_abstention(result))


if __name__ == "__main__":
    unittest.main()
