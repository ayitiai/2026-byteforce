import unittest

from app.demo.query_expansion import (
    build_query_variants,
    creole_search_terms,
    normalize_query,
    split_subquestions,
)


class QueryNormalizationTests(unittest.TestCase):
    def test_unicode_and_whitespace_normalization_preserves_legal_meaning(self):
        source = "  Eske\u00a0lapolis  pa gen dwa arete mwen an 2026 san manda? Article 24-2 "
        normalized = normalize_query(source)
        self.assertEqual(normalized, "Eske lapolis pa gen dwa arete mwen an 2026 san manda? Article 24-2")
        self.assertIn("pa gen dwa", normalized)
        self.assertIn("2026", normalized)
        self.assertIn("24-2", normalized)

    def test_creole_variants_keep_original_and_add_search_hints(self):
        original = "Eske lapolis gen dwa arete mwen san manda?"
        translated = "La police peut-elle arrêter une personne sans mandat ?"
        variants = build_query_variants(original, translated, language="ht")
        self.assertEqual(variants[0], original)
        self.assertIn(translated, variants)
        self.assertTrue(any("arrestation" in query and "mandat" in query for query in variants))

    def test_search_lexicon_adds_terms_without_rewriting_negation(self):
        question = "Eske yo pa ka mete yon moun nan prizon san jijman?"
        terms = creole_search_terms(question)
        variants = build_query_variants(question, "Une personne ne peut pas être emprisonnée sans jugement ?", language="ht")
        self.assertIn("emprisonnement", terms)
        self.assertIn("jijman", question)
        self.assertTrue(any("pa ka" in query for query in variants))

    def test_code_switched_query_gets_creole_expansion(self):
        variants = build_query_variants(
            "La police gen dwa arete mwen san manda ?", language="fr",
        )
        self.assertTrue(any("arrestation" in query and "mandat" in query for query in variants))

    def test_presidential_mandate_question_gets_duration_terms(self):
        terms = creole_search_terms("Konbyen tan manda Prezidan an dire ?")
        self.assertIn("durée", terms)
        self.assertIn("mandat", terms)
        self.assertIn("président", terms)

    def test_explicit_multi_part_question_is_decomposed_into_facets(self):
        question = (
            "Ki dwa yon moun genyen lè yo arete li, kisa lapolis dwe fè, "
            "epi ki konsekans yon arestasyon ilegal?"
        )
        facets = split_subquestions(question)
        self.assertEqual(len(facets), 3)
        variants = build_query_variants(question, language="ht")
        self.assertTrue(all(facet in variants for facet in facets[:2]))

    def test_short_question_is_not_artificially_split(self):
        self.assertEqual(split_subquestions("Kisa lalwa di sou vòl?"), [])


if __name__ == "__main__":
    unittest.main()


class CreoleGlossAndPlanTests(unittest.TestCase):
    """Deterministic Creole gloss and search plan (docs/rag-quality/)."""

    def test_gloss_maps_creole_legal_words_without_accents_or_full_forms(self):
        from app.demo.query_expansion import creole_gloss
        self.assertEqual(creole_gloss("Eske lapolis gen dwa arete mwen san manda?"),
                         "sans mandat écrit police droits arrestation arrêté détenu")
        # Missing accents and the short form "m" do not change the gloss.
        self.assertIn("arrestation", creole_gloss("eske lapolis ka arete m san manda"))
        self.assertEqual(creole_gloss("Kisa lalwa di sou vòl?"), "loi vol")
        self.assertEqual(creole_gloss("Ki vil ki kapital Ayiti ?"), "ville capitale Haïti")
        self.assertEqual(creole_gloss("Bonjou, kijan ou ye ?"), "")

    def test_creole_plan_keeps_the_original_wording_and_anchors_on_the_gloss(self):
        from app.demo.query_expansion import plan_search
        plan = plan_search("Kisa lalwa di sou vòl?", language="ht")
        self.assertEqual(plan.queries, ["loi vol", "Kisa lalwa di sou vòl?"])
        self.assertEqual(plan.weights, [1.0, 0.6])

    def test_an_inconsistent_model_translation_is_not_searched(self):
        from app.demo.query_expansion import plan_search
        question = "Eske lapolis gen dwa arete mwen san manda?"
        wrong = plan_search(question, "Combien d'adresses ont-elles reçues de ma demande?", language="ht")
        self.assertNotIn("Combien d'adresses ont-elles reçues de ma demande?", wrong.queries)
        right = plan_search(question, "La police peut-elle m'arrêter sans mandat ?", language="ht")
        self.assertIn("La police peut-elle m'arrêter sans mandat ?", right.queries)

    def test_french_multi_part_question_gives_one_facet_per_part(self):
        from app.demo.query_expansion import plan_search
        question = ("Quels sont les droits d'une personne arrêtée, quelles sont les obligations de la police "
                    "et quels recours existent après une arrestation illégale ?")
        plan = plan_search(question)
        self.assertEqual(plan.queries[0], question)
        self.assertEqual(len(plan.facet_indexes), 3)

    def test_code_switched_french_question_gets_the_gloss(self):
        from app.demo.query_expansion import plan_search
        plan = plan_search("Ki dwa mwen si la police arrête moi sans mandat?", language="fr")
        self.assertIn("droits", plan.queries[0])
