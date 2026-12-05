import asyncio
import unittest

from app.contracts.internal import AnswerRequest
from app.demo.answer import DEMO_WARNING, NOT_IN_FORCE_WARNING, DemoAnswerService
from app.demo.llm import LLMUnavailable


def passage(chunk_id, article, corpus="CONSTITUTIONAL_RAG"):
    return {
        "chunk_id": chunk_id, "document_id": "doc", "document_title": "Constitution 1987", "corpus_id": corpus,
        "article_number": article, "article_label": f"Article {article}" if article else "Article non identifié",
        "page_start": 1, "page_end": 1, "content": "Texte de l'article.", "rrf_score": 0.03,
        "applicability_note": "Applicabilité non vérifiée.",
    }


class FakeEmbedding:
    def __init__(self):
        self.texts = []

    async def embed_query(self, text):
        self.text = text
        self.texts.append(text)
        return [0.0] * 384


class FakeRepository:
    def __init__(self, rows):
        self.rows = rows

    async def hybrid_search(self, question, vector, corpora, *, candidates, top_k, exclude_sources=None, exclude_chunk_ids=None):
        self.question = question
        self.searched = [*getattr(self, "searched", []), list(corpora)]
        rows = [r for r in self.rows if not corpora or r["corpus_id"] in corpora]
        return rows[:top_k]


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
    def test_settings_work_without_an_optional_creole_translator(self):
        self.assertEqual(service([]).settings["creole_translation"], "local")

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
        svc = service([passage("a", "135")],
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

    def test_creole_question_is_searched_with_the_gloss_and_its_original_wording(self):
        # The local model mistranslates Creole: when the gloss recognises the
        # question, it is not asked to translate it for search.
        embedding = FakeEmbedding()
        svc = service([passage("a", "17")],
                      {"answer": "Fò w gen 18 an [S1].", "used_sources": ["S1"], "insufficient_evidence": False}, embedding=embedding)
        result = run(svc, question="Ki laj pou vote ?", language="ht")
        self.assertEqual(embedding.texts[0], "âge ans")
        self.assertIn("Ki laj pou vote ?", embedding.texts)
        self.assertEqual(result["language"], "ht")
        self.assertEqual(len(svc._llm.calls), 1)  # the answer only
        self.assertIn("créole haïtien", svc._llm.calls[0])

    def test_unrecognised_creole_question_is_still_translated_for_retrieval(self):
        embedding = FakeEmbedding()
        svc = service([passage("a", "17")], {"french": "Question traduite ?"},
                      {"answer": "Repons [S1].", "used_sources": ["S1"], "insufficient_evidence": False}, embedding=embedding)
        run(svc, question="Ki jan pou m fè sa ?", language="ht")
        self.assertEqual(embedding.texts[0], "Ki jan pou m fè sa ?")
        self.assertEqual(len(svc._llm.calls), 2)  # translation for search, then the answer


class LegalStatusWarningTests(unittest.TestCase):
    def test_penal_code_answers_carry_the_not_in_force_warning(self):
        rows = [passage("p", "12", corpus="PENAL_RAG")]
        result = run(service(rows, {"answer": "Le décret de 2020 prévoyait une peine [S1].", "used_sources": ["S1"], "insufficient_evidence": False}))
        self.assertIn(NOT_IN_FORCE_WARNING, result["warnings"])
        self.assertTrue(result["answer"].startswith("Selon le Code pénal de 2020 (décret publié mais non en vigueur"))
        self.assertTrue(result["answer"].endswith("prévoyait une peine [1]."))

    def test_amended_constitution_articles_are_flagged(self):
        rows = [passage("a", "135"), passage("b", "32-1")]
        result = run(service(rows, {"answer": "Conditions [S1, S2].", "used_sources": ["S1", "S2"], "insufficient_evidence": False}))
        amended = [w for w in result["warnings"] if w["type"] == "amended_article"]
        self.assertEqual(len(amended), 1)
        self.assertIn("32-1, 135", amended[0]["message"])

    def test_unamended_articles_get_no_status_warning(self):
        result = run(service([passage("a", "1-1")], {"answer": "La capitale est Port-au-Prince [S1].", "used_sources": ["S1"], "insufficient_evidence": False}))
        types = {w["type"] for w in result["warnings"]}
        self.assertNotIn("amended_article", types)
        self.assertNotIn("not_in_force", types)



class GlobalSearchBalanceTests(unittest.TestCase):
    def test_global_search_keeps_the_best_passages_of_each_corpus(self):
        rows = [passage(f"p{i}", str(i), corpus="PENAL_RAG") for i in range(4)] + [passage("c1", "135")]
        for row, score in zip(rows, (0.05, 0.04, 0.03, 0.02, 0.01)):
            row["rrf_score"] = score
        svc = service(rows, {"answer": "Réponse [S1].", "used_sources": ["S1"], "insufficient_evidence": False})
        run(svc, question="Qui peut être élu ?")
        self.assertEqual(svc._repository.searched, [["CONSTITUTIONAL_RAG"], ["PENAL_RAG"]])
        prompt = svc._llm.calls[0]
        self.assertIn("Article 135", prompt)
        self.assertNotIn("Article 2", prompt)


class CorpusRoutingTests(unittest.TestCase):
    def test_questions_naming_one_corpus_are_routed(self):
        from app.demo.answer import route_corpora
        cases = {
            "Quelles sont les conditions constitutionnelles pour être élu Président ?": ["CONSTITUTIONAL_RAG"],
            "Kisa konstitisyon an di sou prezidan an ?": ["CONSTITUTIONAL_RAG"],
            "Quelle est la peine prévue pour le vol ?": ["PENAL_RAG"],
            "Ki pinisyon pou yon krim ?": ["PENAL_RAG"],
        }
        for question, expected in cases.items():
            self.assertEqual(route_corpora(question, []), (expected, True), question)

    def test_ambiguous_questions_and_explicit_choices_are_left_alone(self):
        from app.demo.answer import route_corpora
        self.assertEqual(route_corpora("La Constitution encadre-t-elle le droit pénal ?", []), ([], False))
        self.assertEqual(route_corpora("Qui nomme le Premier ministre ?", []), ([], False))
        self.assertEqual(route_corpora("Quelle peine ?", ["CONSTITUTIONAL_RAG"]), (["CONSTITUTIONAL_RAG"], False))
        self.assertEqual(route_corpora("La volonté du peuple", []), ([], False))


class GroundingEmbedding(FakeEmbedding):
    """Embeds by keyword: each topic is one axis, so similarities are controlled."""

    TOPICS = ("président", "sénateur", "vol")

    def _vector(self, text):
        text = text.lower()
        raw = [0.1 + sum(text.count(word) for word in (topic,)) for topic in self.TOPICS]
        norm = sum(v * v for v in raw) ** 0.5
        return [v / norm for v in raw]

    async def embed_query(self, text):
        return self._vector(text)

    async def embed_documents(self, texts):
        return [self._vector(text) for text in texts]


def topic_passage(chunk_id, article, text):
    return {**passage(chunk_id, article), "content": text}


class AnswerCacheTests(unittest.TestCase):
    OUTPUT = {"answer": "Conditions [S1].", "used_sources": ["S1"], "insufficient_evidence": False}

    def test_repeated_question_is_served_from_cache_with_an_explicit_warning(self):
        svc = service([passage("a", "135")], dict(self.OUTPUT))
        first = run(svc, question="Conditions pour être Président ?")
        second = run(svc, question="  conditions pour être   président ? ")
        self.assertEqual(len(svc._llm.calls), 1)
        self.assertEqual(second["answer"], first["answer"])
        self.assertNotIn("cached_answer", {w["type"] for w in first["warnings"]})
        self.assertIn("cached_answer", {w["type"] for w in second["warnings"]})

    def test_settings_change_and_cache_bypass_force_a_new_generation(self):
        svc = service([passage("a", "135")], dict(self.OUTPUT), dict(self.OUTPUT), dict(self.OUTPUT))
        run(svc, question="Q ?")
        svc.configure(top_k=3)
        run(svc, question="Q ?")
        request = AnswerRequest(question="Q ?", jurisdictions=["HT"], language="fr")
        asyncio.run(svc.answer(request, use_cache=False))
        self.assertEqual(len(svc._llm.calls), 3)


class ForeignJurisdictionTests(unittest.TestCase):
    def test_creole_questions_about_france_abstain_without_calling_the_llm(self):
        svc = service([passage("a", "1")])
        for question in ("Ki kondisyon pou yon moun divòse an Frans ?", "Ki lalwa sou divòs an Lafrans ?"):
            result = run(svc, question=question, language="ht")
            self.assertEqual(result["code"], "insufficient_evidence", question)
        self.assertEqual(svc._llm.calls, [])


class CitationGroundingTests(unittest.TestCase):
    def test_drops_cited_passages_that_support_no_claim(self):
        rows = [
            topic_passage("a", "147", "Le sénateur est élu pour six ans."),
            topic_passage("b", "135", "Pour être élu président il faut être haïtien ; le président réside dans le pays."),
            topic_passage("c", "200", "Le vol est puni."),
        ]
        answer = "Pour être élu président, il faut être haïtien et résider dans le pays [S1, S2, S3]."
        result = run(service(rows, {"answer": answer, "used_sources": ["S1", "S2", "S3"], "insufficient_evidence": False},
                             embedding=GroundingEmbedding()))
        self.assertEqual([c["source_id"] for c in result["citations"]], ["b"])
        self.assertIn("[1]", result["answer"])
        self.assertNotIn("[1, 2", result["answer"])

    def test_keeps_a_second_passage_that_clearly_supports_another_claim(self):
        rows = [
            topic_passage("a", "135", "Le président est élu au suffrage universel."),
            topic_passage("b", "95", "Le sénateur est élu pour six ans."),
        ]
        answer = "Le président est élu au suffrage universel [S1]. Le sénateur est élu pour six ans [S2]."
        result = run(service(rows, {"answer": answer, "used_sources": ["S1", "S2"], "insufficient_evidence": False},
                             embedding=GroundingEmbedding()))
        self.assertEqual([c["source_id"] for c in result["citations"]], ["a", "b"])

    def test_multi_part_question_keeps_the_cited_source_of_each_part(self):
        rows = [
            topic_passage("a", "135", "Pour être élu président il faut être haïtien."),
            topic_passage("b", "95", "Le sénateur est élu pour six ans."),
        ]
        # The answer is written almost only from S1: claim-level grounding alone would drop S2.
        answer = "Pour être élu président, il faut être haïtien ; le président réside au pays [S1, S2]."
        output = {"answer": answer, "used_sources": ["S1", "S2"], "insufficient_evidence": False}
        single = run(service(rows, dict(output), embedding=GroundingEmbedding()), question="Conditions du président ?")
        self.assertEqual([c["source_id"] for c in single["citations"]], ["a"])
        multi = run(service(rows, dict(output), embedding=GroundingEmbedding()),
                    question="Quelles conditions pour le président ; quel mandat pour le sénateur ?")
        self.assertEqual([c["source_id"] for c in multi["citations"]], ["a", "b"])

    def test_keeps_the_model_citations_when_grounding_fails_or_is_disabled(self):
        rows = [passage("a", "135"), passage("b", "136")]
        output = {"answer": "Conditions [S1, S2].", "used_sources": ["S1", "S2"], "insufficient_evidence": False}
        # FakeEmbedding has no embed_documents: the filter must fail open.
        failing = run(service(rows, dict(output)))
        self.assertEqual(len(failing["citations"]), 2)
        disabled = service(rows, dict(output), embedding=GroundingEmbedding())
        disabled.configure(citation_grounding=False)
        self.assertEqual(len(run(disabled)["citations"]), 2)


if __name__ == "__main__":
    unittest.main()


class SearchPlanTests(unittest.TestCase):
    def test_every_facet_keeps_its_best_passage_in_the_results(self):
        from app.demo.query_expansion import SearchPlan

        class FacetRepository(FakeRepository):
            async def hybrid_search(self, question, vector, corpora, *, candidates, top_k, exclude_sources=None, exclude_chunk_ids=None):
                if question == "facette rare":
                    return [passage("rare", "27")]
                return [passage(f"common{i}", str(100 + i)) for i in range(top_k)]

        svc = service([])
        svc._repository = FacetRepository([])
        plan = SearchPlan()
        plan.add("question complète", 1.0)
        plan.add("autre formulation", 0.6)
        plan.add("facette rare", 0.75, facet=True)
        passages, _ = asyncio.run(svc._search_plan(plan, ["CONSTITUTIONAL_RAG"], 4))
        self.assertEqual(len(passages), 4)
        self.assertIn("rare", [p["chunk_id"] for p in passages])

    def test_explicit_article_lists_and_creole_references_are_parsed(self):
        from app.demo.retrieval import article_references
        self.assertEqual(article_references("Que disent les articles 24-2, 26 et 27 de la Constitution ?"), ["24-2", "26", "27"])
        self.assertEqual(article_references("Kisa atik 24-2 ak 26 di ?"), ["24-2", "26"])
        self.assertEqual(article_references("article 32.1"), ["32-1"])
        self.assertEqual(article_references("en 2024 et 2025"), [])

    def test_table_of_contents_passages_are_excluded_from_dense_and_full_text_search(self):
        import inspect
        from app.demo import retrieval
        source = inspect.getsource(retrieval.DemoRetrievalRepository.hybrid_search)
        self.assertEqual(source.count("_NOT_TOC"), 2)

    def test_prison_questions_are_not_routed_to_the_penal_code_only(self):
        from app.demo.answer import route_corpora
        self.assertEqual(route_corpora("Eske yon moun ka nan prizon san jijman?", []), ([], False))


class SearchTranslationTests(unittest.TestCase):
    def test_recognised_creole_is_never_sent_to_the_local_model_for_search(self):
        class NoCredit:
            model = "gpt-test"

            async def to_french(self, text):
                return None  # external translator unavailable (no credit)

        svc = service([])
        svc._translator = NoCredit()
        self.assertIsNone(asyncio.run(svc._search_translation("Eske lapolis gen dwa arete mwen san manda?")))
        self.assertEqual(svc._llm.calls, [])  # no local translation fallback

    def test_unrecognised_creole_still_falls_back_to_the_local_model(self):
        svc = service([], {"french": "Question traduite ?"})
        self.assertEqual(asyncio.run(svc._search_translation("Ki jan pou m fè sa ?")), "Question traduite ?")
