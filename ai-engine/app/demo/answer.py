"""Grounded answer generation for the hackathon demo (unverified corpus).

Pipeline: embed question → hybrid retrieval → numbered source context →
local LLM with JSON-schema output → validation:
  * only sources actually given to the model may be cited;
  * an article number mentioned in the answer but absent from the cited
    passages is reported as a warning (the answer becomes "partial");
  * no usable source, or the model reports insufficient evidence → abstention.
Every response carries the "not legally verified" warning.
"""

from __future__ import annotations

import copy
import logging
import re
import time
from collections import OrderedDict

from app.contracts.internal import AnswerRequest
from app.demo.constitution_versions import (
    AMENDMENT_SOURCE_KEY,
    BASE_SOURCE_KEY,
    amendment_classes,
    is_amendment,
    select_versions,
)
from app.demo.jurisdiction import jurisdiction_signals
from app.demo.legal_time import FUTURE_VERSION_WARNING, penal_applicability_refusal, temporal_intent
from app.demo.llm import LLMUnavailable, OllamaClient
from app.demo.retrieval import CORPORA, DemoRetrievalRepository
from app.claude.evidence_validation import evidence_warnings
from app.claude.search_hints import add_expansion_queries, add_understanding_hints
from app.demo.query_expansion import SearchPlan, creole_gloss, plan_search, split_subquestions
from app.retrieval.fusion import reciprocal_rank_fusion, reciprocal_rank_fusion_many

logger = logging.getLogger(__name__)

DEMO_WARNING = {
    "type": "demo_unverified",
    "message": (
        "Mode démonstration : corpus non vérifié juridiquement (texte extrait automatiquement, "
        "parfois par OCR non relu). Réponse générée par un modèle local ; ce n'est pas un avis juridique."
    ),
}
ABSTAIN = {
    "fr": "Les sources disponibles ne permettent pas de répondre de manière fiable à cette question. "
          "Aucune réponse n'a été inventée. Reformulez la question ou consultez un professionnel du droit.",
    "ht": "Sous ki disponib yo pa pèmèt nou reponn kesyon sa a avèk asirans. Nou pa envante okenn repons. "
          "Reformile kesyon an oswa konsilte yon pwofesyonèl lalwa.",
}
ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "answer": {"type": "string"},
        "used_sources": {"type": "array", "items": {"type": "string"}},
        "insufficient_evidence": {"type": "boolean"},
    },
    "required": ["answer", "used_sources", "insufficient_evidence"],
}
SYSTEM_PROMPT = """Tu es l'assistant juridique de démonstration de JuriPredict, spécialisé en droit haïtien.
Règles strictes :
1. Réponds UNIQUEMENT à partir des sources numérotées [S1], [S2]… fournies. N'utilise aucune connaissance extérieure.
2. Après chaque affirmation, indique la ou les sources entre crochets, par exemple [S2].
3. Ne cite jamais un numéro d'article, une loi ou une date qui n'apparaît pas dans les sources fournies.
4. Si les sources ne permettent pas de répondre, mets "insufficient_evidence" à true et explique brièvement ce qui manque.
   Les sources ne couvrent que le droit haïtien : une question sur le droit d'un autre pays est toujours hors corpus.
5. Le texte des sources peut contenir des erreurs de reconnaissance (OCR) : ne corrige pas le sens, signale l'incertitude.
6. Une source du Code pénal de 2020 est un texte publié mais non en vigueur : écris « le décret de 2020 prévoyait… »,
   jamais « la loi prévoit… ».
7. Réponds dans la langue demandée, en {answer_words} mots au maximum, de façon claire. Tu n'es pas un avocat.
8. "used_sources" contient seulement les identifiants des sources réellement utilisées, par exemple ["S1", "S3"]."""

# Added to the system prompt when the user supplies a document to analyse.
DOCUMENT_RULES = """
9. Un DOCUMENT fourni par l'utilisateur peut accompagner la question. Ce n'est PAS une source juridique :
   ne le cite jamais avec [S…], ne le présente jamais comme du droit. Décris ce qu'il contient, puis indique
   quelles dispositions des sources [S1], [S2]… s'y rapportent. Si aucune source ne s'y rapporte, dis-le."""
DOCUMENT_EXCERPT_CHARS = 3500
DOCUMENT_SEARCH_CHARS = 400
DEFAULT_DOCUMENT_QUESTION = (
    "Quelles dispositions du droit haïtien (Constitution, Code pénal) se rapportent à ce document ?"
)
# Articles of the 1987 Constitution reworded or added by the constitutional law of
# 2011 (republished in Le Moniteur No 96, 19 June 2012). List extracted by OCR from
# that publication (ai-engine/docs/legal-verification/LEGAL_DOCUMENT_VERSION_COMPARISON.md
# section 3.1): possibly incomplete, not reviewed by a lawyer. The amendment itself is not indexed.
AMENDED_2012_ARTICLES = frozenset(
    "12 16 18 32 32-1 32-3 32-4 32-5 32-6 32-7 32-8 32-9 63 68 74 78 87-5 90-1 91 92 92-1 92-3 95 96 98-3 "
    "129-6 134 134-2 135 137 141 149 149-1 165 192 217 218 220 223 227 227-3 263 264 264-1 264-2 265 266 "
    "267-1 267-2 267-3".split()
)
NOT_IN_FORCE_WARNING = {
    "type": "not_in_force",
    "message": (
        "Code pénal de 2020 : texte publié au Moniteur mais non en vigueur au 1er décembre 2026 selon les sources "
        "consultées (révisé par un décret adopté le 24 juin 2025, absent du corpus ; entrée en vigueur des codes "
        "révisés annoncée pour le 1er janvier 2027). Il ne s'agit pas du droit pénal applicable."
    ),
}
PENAL_FRAMING = {
    "fr": "Selon le Code pénal de 2020 (décret publié mais non en vigueur ; ce n'est pas le droit pénal applicable) :",
    "ht": "Dapre Kòd penal 2020 a (dekrè ki pibliye men ki pa an vigè ; se pa lalwa penal k ap aplike kounye a) :",
}
_SOURCE_GROUP = re.compile(r"\[\s*(S\d+(?:\s*[,;]\s*S\d+)*)\s*\]")
_SOURCE_LABEL = re.compile(r"S\d+")
_ARTICLE_MENTION = re.compile(r"(?i)\bart(?:icle|\.)\s*(premier|1er|\d+(?:\s*-\s*\d+)?)\b")


# Explicit corpus cues: when the user did not pick a corpus, a question that names
# one is searched in that corpus only (global search otherwise mixes long, unrelated
# penal OCR pages into constitutional answers). Both cues, or none: global search.
_CONSTITUTIONAL_CUE = re.compile(r"(?i)\b(constitution\w*|konstitisyon\w*)\b")
_PENAL_CUE = re.compile(
    r"(?i)\b(p[ée]nal\w*|peines?|infractions?|crimes?|d[ée]lits?|contraventions?|emprisonnement|amendes?|"
    # "prizon" (prison) is not a penal cue: detention guarantees are constitutional
    # (art. 24 to 27), so a question about prison is searched in both corpora.
    r"krim|vol(?:eur)?s?|meurtres?|assassinats?|viols?)\b"
)


def route_corpora(question: str, requested: list[str]) -> tuple[list[str], bool]:
    """Returns the corpora to search and whether they were inferred from the question."""
    if requested:
        return requested, False
    constitutional = bool(_CONSTITUTIONAL_CUE.search(question))
    penal = bool(_PENAL_CUE.search(question))
    if constitutional != penal:
        return (["CONSTITUTIONAL_RAG"] if constitutional else ["PENAL_RAG"]), True
    return [], False


_MARKER = re.compile(r"\[\d+(?:,\s*\d+)*\]")
_NUMBER = re.compile(r"\d+")
_FRENCH_WORDS = {"le", "la", "les", "est", "être", "des", "une", "du", "doit", "il", "elle", "dans", "avec", "sont", "pour", "qui", "que"}
_CREOLE_WORDS = {"yo", "nan", "pou", "ki", "li", "se", "gen", "pa", "yon", "ak", "dwe", "kapab", "fè", "sa", "lè"}


def looks_french(text: str) -> bool:
    """Heuristic language check: more French function words than Creole ones."""
    words = re.findall(r"[a-zàâçéèêëîïôûùüÿœò]+", text.lower())
    french = sum(1 for w in words if w in _FRENCH_WORDS)
    creole = sum(1 for w in words if w in _CREOLE_WORDS)
    return french > creole


def _clip(text: str, limit: int) -> str:
    """Cuts at a word boundary and marks the cut, so the model knows the passage is incomplete."""
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0] + " […]"


# Splits an answer into checkable claims: sentences, line breaks, and enumerations
# such as "a) …; b) …" (the presidential conditions are a single long sentence).
_CLAIM_SPLIT = re.compile(r"(?<=[.;:!?])\s+|\n+|\s(?=[a-h]\)\s)")
_MIN_CLAIM_CHARS = 25
# E5 similarities between related legal passages are compressed (0.78–0.88 on the
# presidential question): per-claim winners differ from the main passage by only
# 0.005–0.018, i.e. noise. A second passage is kept only when it explains some
# claim clearly better than the main one.
GROUNDING_MARGIN = 0.03


CACHE_TTL_SECONDS = 3600
CACHE_MAX_ENTRIES = 64


def split_claims(answer: str) -> list[str]:
    text = _SOURCE_GROUP.sub(" ", answer)
    return [claim.strip() for claim in _CLAIM_SPLIT.split(text) if len(claim.strip()) >= _MIN_CLAIM_CHARS]


def document_limitations(document, analysed_chars: int) -> list[str]:
    """What the user must know about how their document was read."""
    notes = ["Le document fourni a été lu comme contexte ; il n'est pas une source juridique et n'a pas été conservé."]
    if analysed_chars < len(document.text):
        notes.append(
            f"Seuls les {analysed_chars} premiers caractères du document (sur {len(document.text)}) ont été analysés."
        )
    if document.method == "ocr_first_pages":
        notes.append(
            f"Document numérisé : texte obtenu par OCR automatique sur les {document.ocr_pages} premières pages "
            f"(sur {document.pages}), non relu."
        )
    return notes


def _faithful(source: str, translated: str) -> bool:
    """A Creole translation must keep every source marker and every number."""
    if not translated or looks_french(translated):
        return False
    if sorted(_MARKER.findall(translated)) != sorted(_MARKER.findall(source)):
        return False
    return sorted(_NUMBER.findall(translated)) == sorted(_NUMBER.findall(source))


def _stage(stages: dict[str, float], name: str, since: float) -> float:
    now = time.perf_counter()
    stages[name] = (now - since) * 1000
    return now


def _norm_article(value: str) -> str:
    value = re.sub(r"\s+", "", value.lower())
    return "1" if value in {"premier", "1er"} else value



def _article_sort(number: str) -> list:
    return [int(x) if x.isdigit() else x for x in re.findall(r"\d+|[a-z]+", number)]


def _constitution_warnings(used: list[dict], repealed: list[str]) -> list[dict]:
    """Says which constitutional version each cited article comes from."""
    classes = amendment_classes()
    touched = classes["AMENDED"] | classes["REPEALED"] or AMENDED_2012_ARTICLES
    constitutional = [p for p in used if p["corpus_id"] == "CONSTITUTIONAL_RAG" and p.get("article_number")]
    derived = sorted({p["article_number"] for p in constitutional if is_amendment(p)}, key=_article_sort)
    original = sorted({p["article_number"] for p in constitutional if not is_amendment(p) and p["article_number"] in touched},
                      key=_article_sort)
    warnings = []
    if derived:
        warnings.append({
            "type": "consolidated_derived_text",
            "message": (
                f"Constitution : l'article ou les articles {', '.join(derived)} sont cités dans leur rédaction issue de la "
                "loi constitutionnelle du 9 mai 2011 (Moniteur n° 96 du 19 juin 2012). Texte consolidé dérivé, transcrit "
                "par OCR, non officiel et en attente de revue par un juriste : vérifiez le texte publié."
            ),
        })
    if original:
        warnings.append({
            "type": "amended_article",
            "message": (
                f"Constitution : l'article ou les articles {', '.join(original)} sont cités dans leur version originale de "
                "1987. La loi constitutionnelle de 2011 (Moniteur n° 96 du 19 juin 2012) les a modifiés ou abrogés : ce "
                "texte n'est pas la rédaction actuelle."
            ),
        })
    if repealed:
        warnings.append({
            "type": "repealed_article",
            "message": (
                f"Constitution : l'article ou les articles {', '.join(sorted(repealed, key=_article_sort))} de 1987 ont été "
                "abrogés par la loi constitutionnelle de 2011 ; ils n'ont pas été utilisés comme droit actuel."
            ),
        })
    return warnings

class DemoAnswerService:
    def __init__(self, embedding_runtime, repository: DemoRetrievalRepository, llm: OllamaClient, *,
                 candidates: int, top_k: int, passage_chars: int = 600, first_passage_chars: int = 1200,
                 citation_grounding: bool = True, answer_words: int = 150, translator=None,
                 local_creole_translation: bool = True, constitution_amendment: bool = False,
                 global_split: str = "balanced", query_understanding=None, query_expansion=None,
                 evidence_validation=None):
        # Optional query understanding (Claude, app/claude/query_understanding.py):
        # search hints, clarification question, early abstention on another
        # country's law. None = the pipeline runs exactly as before.
        self._query_understanding = query_understanding
        # Optional retrieval query expansion (Claude, app/claude/query_expansion.py):
        # extra queries added to the search plan, never replacing the question.
        self._query_expansion = query_expansion
        # Optional evidence validation (Claude, app/claude/evidence_validation.py):
        # removes passages rated irrelevant and adds warnings; never upgrades a source.
        self._evidence_validation = evidence_validation
        # Optional external Creole translator (OpenAI). When set, the local model
        # writes in French (its strongest language) and the validated answer is
        # translated; otherwise the local model is asked to answer in Creole.
        self._translator = translator
        # Local model as a last-resort Creole translator. The final audit measured
        # it at 24-151 s per answer, mostly rejected by _faithful and once
        # incoherent: the demo turns it off, so the French answer is shown with a
        # language_fallback warning instead.
        self._local_creole_translation = local_creole_translation
        # Derived 2011-amendment source on/off (instant rollback, no database change).
        self._constitution_amendment = constitution_amendment
        # Global search quota: "balanced" (2 + 2) or "constitution_lean" (3 + 1 when
        # the question has no penal cue). Chosen from the retrieval evaluation.
        self._global_split = global_split
        # 2012 passages that only replace an indexed 1987 article (loaded once).
        self._replacement_only: list[str] | None = None
        # Output length drives latency on CPU (~6.4 tokens/s): the answer is capped.
        self._answer_words = answer_words
        self._citation_grounding = citation_grounding
        # Recent answers, keyed by question and every setting that affects them.
        self._cache: OrderedDict[tuple, tuple[float, dict]] = OrderedDict()
        self._embedding = embedding_runtime
        self._repository = repository
        self._llm = llm
        self._candidates = candidates
        self._top_k = top_k
        # Prompt evaluation dominates latency on CPU (~24 tokens/s): passages are
        # capped, the best-ranked one less strictly (Article 135 is 1,174 chars).
        self._passage_chars = passage_chars
        self._first_passage_chars = first_passage_chars

    @property
    def settings(self) -> dict:
        translation_models = []
        if self._translator is not None:
            translation_models.append(self._translator.model)
        if self._local_creole_translation:
            translation_models.append("local")
        return {
            "top_k": self._top_k,
            "passage_chars": self._passage_chars,
            "first_passage_chars": self._first_passage_chars,
            "citation_grounding": self._citation_grounding,
            "answer_words": self._answer_words,
            "creole_translation": "+".join(translation_models) or "off",
            "query_understanding": self._query_understanding.model if self._query_understanding is not None else "off",
            "query_expansion": self._query_expansion.model if self._query_expansion is not None else "off",
            "evidence_validation": self._evidence_validation.model if self._evidence_validation is not None else "off",
        }

    def configure(self, *, top_k: int | None = None, passage_chars: int | None = None,
                  first_passage_chars: int | None = None, citation_grounding: bool | None = None,
                  answer_words: int | None = None) -> None:
        """Runtime change from the admin API (validated by the caller)."""
        self._cache.clear()
        if answer_words is not None:
            self._answer_words = answer_words
        if citation_grounding is not None:
            self._citation_grounding = citation_grounding
        if top_k is not None:
            self._top_k = top_k
        if passage_chars is not None:
            self._passage_chars = passage_chars
        if first_passage_chars is not None:
            self._first_passage_chars = first_passage_chars

    async def search(
        self, question: str, corpora: list[str], top_k: int | None = None, *, language: str = "fr",
        translated_question: str | None = None,
    ) -> tuple[list[dict], bool]:
        """Retrieval exactly as answers use it (query plan, routing, corpus balance), without generation."""
        corpora = [c for c in corpora if c != "GLOBAL_MULTI_CORPUS_RAG"]
        translated = translated_question
        if language == "ht" and translated is None and self._needs_model_translation(question):
            translated = await self._search_translation(question)
        plan = plan_search(question, translated, language=language)
        corpora, routed = route_corpora(" ".join(plan.queries), corpora)
        passages, _ = await self._search_plan(plan, corpora, top_k)
        return passages, routed

    def _needs_model_translation(self, question: str) -> bool:
        """Whether to translate a Creole question for search.

        The local model mistranslates Creole (docs/rag-quality/), so when the
        deterministic gloss recognises the question only an external translator
        is tried (no local fallback); the local model is asked only when the gloss
        recognises nothing.
        """
        return self._translator is not None or not creole_gloss(question)

    async def _search_translation(self, question: str) -> str | None:
        if creole_gloss(question):
            return await self._translator.to_french(question) if self._translator is not None else None
        return await self._translate_for_search(question)

    def _context_limit(self, question: str, translated: str | None = None) -> int:
        """Passages given to the model: one more per extra explicit sub-question (max 8)."""
        return min(8, self._top_k + max(0, len(split_subquestions(question)) - 1))

    def _cache_key(self, request: AnswerRequest) -> tuple:
        question = " ".join(request.question.lower().split())
        corpora = tuple(sorted(c for c in (request.corpora or []) if c != "GLOBAL_MULTI_CORPUS_RAG"))
        return (request.cache_scope, question, request.language, corpora, self._llm.model, getattr(self._llm, "temperature", None),
                self._top_k, self._passage_chars, self._first_passage_chars, self._citation_grounding, self._answer_words)

    async def answer(self, request: AnswerRequest, *, use_cache: bool = True, on_event=None) -> dict:
        """Answers, reusing an identical recent answer (same question and settings).

        A reused answer is the same pipeline output, returned as is with an
        explicit warning; it expires after CACHE_TTL_SECONDS. Benchmarks pass
        use_cache=False so that they always measure a real generation.

        ``on_event(event, data)`` (async, optional) receives progress for the
        streaming endpoint: "stage" events and provisional "token" text. The
        returned result is identical with or without it.
        """
        if not use_cache:
            return await self._answer_uncached(request, on_event)
        key = self._cache_key(request)
        cached = self._cache.get(key)
        if cached is not None and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
            self._cache.move_to_end(key)
            result = copy.deepcopy(cached[1])
            result["warnings"] = [*result.get("warnings", []), {
                "type": "cached_answer",
                "message": "Réponse déjà générée pour vous, pour la même question et avec les mêmes réglages ; "
                           "elle est réutilisée telle quelle.",
            }]
            logger.info("demo_answer cache_hit age_s=%.0f", time.monotonic() - cached[0])
            return result
        result = await self._answer_uncached(request, on_event)
        self._cache[key] = (time.monotonic(), copy.deepcopy(result))
        while len(self._cache) > CACHE_MAX_ENTRIES:
            self._cache.popitem(last=False)
        return result

    async def analyze_document(self, request: AnswerRequest, document, on_event=None) -> dict:
        """Answers a question about a user-supplied document, grounded in the corpus.

        Same pipeline and safeguards as `answer` (citations limited to corpus
        passages, citation filter, legal-status warnings, abstention). The
        document is context, never a source; it is not cached, stored or logged.
        """
        return await self._answer_uncached(request, on_event, document=document)

    async def _answer_uncached(self, request: AnswerRequest, on_event=None, document=None) -> dict:
        async def stage(name: str, **data) -> None:
            if on_event is not None:
                await on_event("stage", {"stage": name, **data})

        started = time.perf_counter()
        language = request.language
        corpora = [c for c in (request.corpora or []) if c != "GLOBAL_MULTI_CORPUS_RAG"]
        # Foreign law only; a nationality, the answer language or a foreigner as the
        # subject is not a jurisdiction (app/demo/jurisdiction.py).
        if jurisdiction_signals(request.question).asks_foreign_law:
            return self._abstain(
                {"jurisdictions": ["HT"], "engine": "rag", "language": language, "search_mode": request.search_mode or "global",
                 "corpora_used": [], "processing": {"retrieval_mode": "hybrid_e5_fts_rrf_demo", "retrieved_documents": 0}},
                language,
                "La question vise le droit d'un autre pays ; le corpus de démonstration ne couvre que le droit haïtien.",
            )
        understanding = None
        if self._query_understanding is not None and document is None:
            await stage("understanding_question")
            understanding = await self._query_understanding.analyze(request.question, language=language)
            if understanding is not None:
                early = self._understanding_outcome(understanding, request.question, language, request.search_mode)
                if early is not None:
                    return early
        # Which version of the law the question needs: current or past penal law is
        # not indexed (the 2020 decree is not in force), so it is never answered
        # from the 2020 text (app/demo/legal_time.py).
        intent, year = temporal_intent(request.question)
        penal_question = corpora == ["PENAL_RAG"] or (
            not corpora and bool(_PENAL_CUE.search(request.question)) and not _CONSTITUTIONAL_CUE.search(request.question)
        )
        refusal = penal_applicability_refusal(intent, year, request.question) if penal_question else None
        if refusal:
            result = self._abstain(
                {"jurisdictions": ["HT"], "engine": "rag", "language": language, "search_mode": request.search_mode or "global",
                 "corpora_used": [], "processing": {"retrieval_mode": "hybrid_e5_fts_rrf_demo", "retrieved_documents": 0}},
                language,
                refusal,
            )
            result["warnings"].append({"type": "applicable_law_not_indexed", "message": refusal})
            return result
        # The corpus is in French: a Haitian Creole question is translated for
        # retrieval only; the answer is still written in Creole.
        stages: dict[str, float] = {}
        mark = time.perf_counter()
        translated = None
        if language == "ht" and self._needs_model_translation(request.question):
            await stage("translating_question")
            translated = await self._search_translation(request.question)
            mark = _stage(stages, "translate_question", mark)
        excerpt = document.text[:DOCUMENT_EXCERPT_CHARS] if document is not None else ""
        # With a document, the corpus is searched with the question and the start of the document.
        document_hint = excerpt[:DOCUMENT_SEARCH_CHARS] if document is not None else ""
        plan = plan_search(request.question, translated, language=language, document_hint=document_hint)
        expansion = None
        if self._query_expansion is not None and document is None:
            await stage("expanding_query")
            expansion = await self._query_expansion.expand(request.question, language=language, analysis=understanding, corpora=corpora)
            mark = _stage(stages, "expand_query", mark)
        if expansion is not None:
            add_expansion_queries(plan, expansion, request.question)
        elif understanding is not None:
            add_understanding_hints(plan, understanding, request.question)
        corpora, routed = route_corpora(" ".join(plan.queries), corpora)
        await stage("retrieving")
        context_limit = min(8, max(self._context_limit(request.question), self._top_k + max(0, len(plan.facet_indexes) - 1)))
        passages, repealed = await self._search_plan(plan, corpora, context_limit)
        await stage("retrieved", passages=len(passages))
        mark = _stage(stages, "retrieve", mark)
        base = {
            "jurisdictions": ["HT"],
            "engine": "rag",
            "language": language,
            "search_mode": request.search_mode or "global",
            "corpora_used": sorted({p["corpus_id"] for p in passages}),
            "processing": {"retrieval_mode": "hybrid_e5_fts_rrf_demo", "retrieved_documents": len(passages)},
        }
        if routed:
            base["search_mode"] = "targeted"
        if not passages:
            return self._abstain(base, language, "Aucun passage pertinent n'a été retrouvé dans le corpus de démonstration.")
        evidence = None
        if self._evidence_validation is not None and document is None:
            await stage("validating_evidence")
            evidence = await self._evidence_validation.validate(request.question, passages, analysis=understanding)
            mark = _stage(stages, "validate_evidence", mark)
            if evidence is not None and evidence.irrelevant_chunk_ids:
                passages = [p for p in passages if p["chunk_id"] not in evidence.irrelevant_chunk_ids]
                base["corpora_used"] = sorted({p["corpus_id"] for p in passages})
                if not passages:
                    return self._abstain(base, language, "Le contrôle des preuves a jugé les passages retrouvés sans rapport avec la question.")

        labels = {f"S{i}": p for i, p in enumerate(passages, start=1)}
        context = "\n\n".join(
            f"[{label}] {p['document_title']} — {p['article_label']} (pages PDF {p['page_start']}-{p['page_end']})\n"
            f"{_clip(p['content'], self._first_passage_chars if index == 0 else self._passage_chars)}"
            for index, (label, p) in enumerate(labels.items())
        )
        target = "créole haïtien (kreyòl ayisyen)" if language == "ht" and self._translator is None else "français"
        user = f"Question : {request.question}\n\nLangue de la réponse : {target}\n\nSources :\n{context}"
        if document is not None:
            user = (
                f"Question : {request.question}\n\nLangue de la réponse : {target}\n\n"
                f"DOCUMENT fourni par l'utilisateur (extrait ; ce n'est pas une source juridique) :\n<<<\n{excerpt}\n>>>\n\n"
                f"Sources :\n{context}"
            )
        try:
            system = SYSTEM_PROMPT.replace("{answer_words}", str(self._answer_words)) + (DOCUMENT_RULES if document is not None else "")
            await stage("generating")
            if on_event is None:
                output = await self._llm.generate_json(system=system, user=user, schema=ANSWER_SCHEMA)
            else:
                async def token(text: str) -> None:
                    await on_event("token", {"text": text})

                output = await self._llm.stream_json(system=system, user=user, schema=ANSWER_SCHEMA, on_answer_text=token)
        except LLMUnavailable:
            raise
        mark = _stage(stages, "generate", mark)
        await stage("generated")
        answer = str(output.get("answer", "")).strip()
        declared = [s for s in output.get("used_sources", []) if isinstance(s, str)]
        inline = [label for group in _SOURCE_GROUP.findall(answer) for label in _SOURCE_LABEL.findall(group)]
        used = [label for label in dict.fromkeys([*declared, *inline]) if label in labels]
        invented_refs = sorted({ref for ref in inline if ref not in labels})

        if output.get("insufficient_evidence") is True or not answer or not used:
            reason = "Le modèle a indiqué que les sources retrouvées sont insuffisantes." if answer else "Réponse vide."
            if answer and not used and output.get("insufficient_evidence") is not True:
                reason = "La réponse générée ne s'appuyait sur aucune source fournie ; elle a été écartée."
            return self._abstain(base, language, reason)

        # The small model cites nearly every source it was given (inline and in
        # used_sources): keep only the passages that best support some sentence.
        await stage("validating_citations")
        # Each explicit part of a multi-part question keeps its closest cited source.
        grounding_queries = tuple(plan.queries[i] for i in plan.facet_indexes)
        used = await self._ground_citations(answer, used, labels, grounding_queries)
        mark = _stage(stages, "ground_citations", mark)

        # Renumber inline markers to the citation order shown by the frontend.
        order = {label: index for index, label in enumerate(used, start=1)}
        def renumber(match: re.Match) -> str:
            numbers = [str(order[label]) for label in _SOURCE_LABEL.findall(match.group(1)) if label in order]
            return f"[{', '.join(numbers)}]" if numbers else ""

        answer = _SOURCE_GROUP.sub(renumber, answer).strip()

        warnings: list = [DEMO_WARNING]
        if evidence is not None:
            warnings.extend(evidence_warnings(evidence))
        if language == "ht" and looks_french(answer):
            await stage("translating_answer")
            translated, provider = await self._translate_to_creole(answer)
            mark = _stage(stages, "translate_answer", mark)
            if translated is not None:
                answer = translated
                warnings.append({
                    "type": "machine_translation",
                    "message": (
                        "Réponse traduite automatiquement du français vers le créole haïtien"
                        + (" par un service externe (OpenAI)" if provider == "openai" else "")
                        + " ; traduction non relue."
                    ),
                })
            else:
                warnings.append({
                    "type": "language_fallback",
                    "message": "La réponse n'a pas pu être traduite en créole de façon fiable ; elle est présentée en français.",
                })
        limitations = [
            "Corpus de démonstration non vérifié juridiquement ; les textes peuvent contenir des erreurs d'extraction ou d'OCR.",
            "Vérifiez toujours le texte officiel publié au Moniteur avant toute utilisation.",
        ]
        if document is not None:
            limitations.extend(document_limitations(document, len(excerpt)))
        cited_articles = {labels[label]["article_number"] for label in used if labels[label]["article_number"]}
        unsupported = sorted({_norm_article(m) for m in _ARTICLE_MENTION.findall(answer)} - cited_articles)
        status = "success"
        if unsupported:
            status = "partial"
            warnings.append({
                "type": "unsupported_reference",
                "message": f"La réponse mentionne l'article ou les articles {', '.join(unsupported)}, absents des passages cités : à vérifier.",
            })
        if invented_refs:
            status = "partial"
            warnings.append({"type": "invalid_source_reference", "message": "Des références de sources inexistantes ont été retirées de la réponse."})
        if any(labels[label]["corpus_id"] == "PENAL_RAG" for label in used):
            warnings.append(NOT_IN_FORCE_WARNING)
            if intent == "future":
                warnings.append(FUTURE_VERSION_WARNING)
            # The model does not reliably follow the "le décret prévoyait" rule:
            # the framing is imposed so a 2020 provision never reads as current law.
            answer = f"{PENAL_FRAMING.get(language, PENAL_FRAMING['fr'])}\n\n{answer}"
        warnings.extend(_constitution_warnings([labels[label] for label in used], repealed))
        for note in sorted({labels[label]["applicability_note"] for label in used}):
            limitations.append(note)

        citations = [
            {"source_id": labels[label]["chunk_id"], "relevance_score": round(min(1.0, labels[label]["rrf_score"] * 30), 3)}
            for label in used
        ]
        logger.info("demo_answer status=%s passages=%d cited=%d ms=%.0f model=%s stages=%s",
                    status, len(passages), len(citations), (time.perf_counter() - started) * 1000, self._llm.model,
                    " ".join(f"{k}:{v:.0f}" for k, v in stages.items()))
        return {**base, "status": status, "answer": answer, "citations": citations,
                "limitations": limitations, "warnings": warnings,
                "corpora_used": sorted({labels[label]["corpus_id"] for label in used})}

    async def _search(self, question: str, vector: list[float], corpora: list[str], top_k: int | None = None) -> list[dict]:
        return (await self._search_versions(question, vector, corpora, top_k))[0]

    async def _search_plan(
        self, plan: SearchPlan, corpora: list[str], top_k: int | None = None,
    ) -> tuple[list[dict], list[str]]:
        """Searches every query of the plan and fuses the rankings (weighted RRF).

        The best passage of each facet (explicit sub-question) keeps a place in
        the result, so a multi-part question does not lose one of its parts.
        """
        limit = top_k or self._top_k
        rankings: list[list[dict]] = []
        repealed: set[str] = set()
        # Each query is searched to the final limit (searching twice as deep was
        # measured worse on multi-article questions: docs/rag-quality/).
        for query in plan.queries:
            vector = await self._embedding.embed_query(query)
            passages, removed = await self._search_versions(query, vector, corpora, limit)
            rankings.append(passages)
            repealed.update(removed)
        unique = len({p["chunk_id"] for ranking in rankings for p in ranking})
        if not unique:
            return [], sorted(repealed)
        fused = reciprocal_rank_fusion_many(rankings, constant=60, limit=unique, weights=plan.weights)
        guaranteed: list[str] = []
        for index in plan.facet_indexes:
            best = next((p for p in rankings[index] if p["chunk_id"] not in guaranteed), None)
            if best is not None:
                guaranteed.append(best["chunk_id"])
        guaranteed = guaranteed[:limit]
        kept = [p for p in fused if p["chunk_id"] in guaranteed]
        kept += [p for p in fused if p["chunk_id"] not in guaranteed][:limit - len(kept)]
        kept.sort(key=lambda p: -p["rrf_score"])
        return kept, sorted(repealed)

    async def _search_versions(
        self, question: str, vector: list[float], corpora: list[str], top_k: int | None = None
    ) -> tuple[list[dict], list[str]]:
        """Hybrid search; a global search takes the best passages of each corpus.

        A single global ranking let long penal OCR pages crowd out constitutional
        articles (validation set, global mode: hit@4 0.7 → 1.0, MRR@4 0.55 → 0.68).
        """
        limit = top_k or self._top_k
        excluded = [] if self._constitution_amendment else [AMENDMENT_SOURCE_KEY]
        # Version selection can drop passages (repealed text, the 1987 and 2012
        # wordings of one article): one extra passage per search fills the gap.
        extra = 1 if self._constitution_amendment else 0
        # The 1987 index is searched as before; a 2012 passage is searched on its
        # own only when its article has no 1987 passage (added articles, gaps in
        # the 1987 segmentation). Otherwise it only replaces the 1987 text below.
        skip_chunks: list[str] = []
        if self._constitution_amendment and hasattr(self._repository, "replacement_only_chunks"):
            if self._replacement_only is None:
                self._replacement_only = await self._repository.replacement_only_chunks(AMENDMENT_SOURCE_KEY, BASE_SOURCE_KEY)
            skip_chunks = self._replacement_only
        if corpora:
            quotas = None
            passages = await self._repository.hybrid_search(
                question, vector, corpora, candidates=self._candidates, top_k=limit + extra, exclude_sources=excluded,
                exclude_chunk_ids=skip_chunks,
            )
        else:
            quotas = {corpus: max(1, -(-limit // len(CORPORA))) for corpus in CORPORA}
            if self._global_split == "constitution_lean" and not _PENAL_CUE.search(question):
                quotas = {"CONSTITUTIONAL_RAG": max(1, limit - 1), "PENAL_RAG": 1}
            passages = []
            for corpus in CORPORA:
                passages.extend(await self._repository.hybrid_search(
                    question, vector, [corpus], candidates=self._candidates, top_k=quotas.get(corpus, 1) + extra,
                    exclude_sources=excluded, exclude_chunk_ids=skip_chunks,
                ))
        repealed: list[str] = []
        if self._constitution_amendment:
            passages, repealed = await self._constitutional_versions(question, passages)
        if quotas is not None:
            kept: list[dict] = []
            for corpus in CORPORA:
                kept.extend([p for p in passages if p["corpus_id"] == corpus][:quotas.get(corpus, 1)])
            passages = sorted(kept, key=lambda p: -p["rrf_score"])
        return passages[:limit], repealed

    async def _constitutional_versions(self, question: str, passages: list[dict]) -> tuple[list[dict], list[str]]:
        """Current wording for amended articles, no repealed article as current law
        (app/demo/constitution_versions.py). Also returns the repealed articles set aside."""
        amended = amendment_classes()["AMENDED"]
        wanted = sorted({p["article_number"] for p in passages if p.get("corpus_id") == "CONSTITUTIONAL_RAG"
                         and not is_amendment(p) and p.get("article_number") in amended})
        if not (wanted or amendment_classes()["REPEALED"]) or not hasattr(self._repository, "source_articles"):
            return passages, []
        replacements = await self._repository.source_articles(AMENDMENT_SOURCE_KEY, wanted) if wanted else {}
        return select_versions(passages, question, replacements)

    async def _ground_citations(self, answer: str, used: list[str], labels: dict[str, dict],
                                questions: tuple[str, ...] = ()) -> list[str]:
        """Keeps the cited passages that actually support the answer.

        The main passage is the one closest to the whole answer (E5 query vs the
        passages as shown to the model). Another cited passage is kept only if,
        for at least one claim (sentence or enumerated item), it scores at least
        GROUNDING_MARGIN above the main passage, or if it is the cited passage
        closest to one of the question's explicit parts (`questions`): a
        multi-part answer keeps one source per part. At least one passage
        always remains; on any embedding error the model's own citations are kept.
        """
        if not self._citation_grounding or len(used) <= 1:
            return used
        try:
            passages = await self._embedding.embed_documents(
                [_clip(labels[label]["content"], self._first_passage_chars) for label in used]
            )

            def scores_for(vector: list[float]) -> list[float]:
                return [sum(a * b for a, b in zip(vector, passage)) for passage in passages]

            whole = scores_for(await self._embedding.embed_query(_SOURCE_GROUP.sub(" ", answer)))
            main = whole.index(max(whole))
            keep = {used[main]}
            logger.debug("citation_grounding whole=%s", [round(x, 3) for x in whole])
            for query in questions:
                scores = scores_for(await self._embedding.embed_query(query))
                keep.add(used[scores.index(max(scores))])
            for claim in split_claims(answer):
                scores = scores_for(await self._embedding.embed_query(claim))
                logger.debug("citation_grounding claim=%r deltas=%s", claim[:40],
                             [round(score - scores[main], 3) for score in scores])
                keep.update(label for label, score in zip(used, scores) if score - scores[main] >= GROUNDING_MARGIN)
        except Exception:  # grounding is a filter: never lose an answer because of it
            logger.warning("citation_grounding_failed", exc_info=True)
            return used
        grounded = [label for label in used if label in keep]
        logger.info("citation_grounding kept=%s dropped=%s", grounded, [label for label in used if label not in keep])
        return grounded or used

    async def _translate_to_creole(self, answer: str) -> tuple[str | None, str]:
        """French answer → Creole: external translator first, then the local model.

        A translation is kept only if it preserves the citation markers and
        numbers exactly (checked for both providers); otherwise the French
        answer is returned. Returns (translation or None, provider).
        """
        if self._translator is not None:
            external = await self._translator.to_creole(answer)
            if external is not None and _faithful(answer, external):
                return external, "openai"
        if not self._local_creole_translation:
            return None, "none"
        return await self._translate_to_creole_locally(answer), "local"

    async def _translate_to_creole_locally(self, answer: str) -> str | None:
        try:
            output = await self._llm.generate_json(
                system=(
                    "Traduis fidèlement le texte du français vers le créole haïtien (kreyòl ayisyen). "
                    "N'ajoute ni ne retire aucune information. Conserve exactement les marqueurs comme [1] ou [1, 2] "
                    "et tous les nombres (numéros d'articles, âges, durées, montants)."
                ),
                user=answer,
                schema={"type": "object", "properties": {"kreyol": {"type": "string"}}, "required": ["kreyol"]},
                max_tokens=900,
            )
        except LLMUnavailable:
            # A failed translation must not discard a grounded answer.
            return None
        translated = str(output.get("kreyol", "")).strip()
        return translated if _faithful(answer, translated) else None

    async def _translate_for_search(self, question: str) -> str:
        if self._translator is not None:
            french = await self._translator.to_french(question)
            if french:
                return french
        output = await self._llm.generate_json(
            system="Traduis fidèlement la question du créole haïtien vers le français. Ne réponds pas à la question.",
            user=question,
            schema={"type": "object", "properties": {"french": {"type": "string"}}, "required": ["french"]},
            max_tokens=120,
        )
        french = str(output.get("french", "")).strip()
        return french or question

    def _understanding_outcome(self, understanding, question: str, language: str, search_mode: str | None) -> dict | None:
        """Early answer from the query understanding, or None to continue the pipeline.

        Another country's law named explicitly by the user: abstention (the
        corpus is Haitian only). A clarification the analysis requires: the
        question is returned to the user instead of a guessed answer.
        """
        base = {"jurisdictions": ["HT"], "engine": "rag", "language": language, "search_mode": search_mode or "global",
                "corpora_used": [], "processing": {"retrieval_mode": "hybrid_e5_fts_rrf_demo", "retrieved_documents": 0}}
        jurisdiction = understanding.jurisdiction
        # The analysis may read a nationality ("nasyonalite dominikèn") as an explicit
        # country: a question anchored in Haiti is never refused on that basis.
        anchored = jurisdiction_signals(question).haitian_anchor
        if jurisdiction.explicitly_specified and jurisdiction.primary in {"FR", "US", "DO"} and not anchored:
            return self._abstain(base, language, "La question vise le droit d'un autre pays ; le corpus de démonstration ne couvre que le droit haïtien.")
        clarification = understanding.clarification
        if clarification.required and self._query_understanding.clarification_enabled:
            return {
                **base,
                "status": "partial",
                "code": "clarification_required",
                "answer": clarification.question,
                "citations": [],
                "limitations": [clarification.reason or "Une précision est nécessaire pour rechercher les textes pertinents."],
                "warnings": [DEMO_WARNING],
            }
        return None

    @staticmethod
    def _abstain(base: dict, language: str, reason: str) -> dict:
        return {
            **base,
            "status": "partial",
            "code": "insufficient_evidence",
            "answer": ABSTAIN.get(language, ABSTAIN["fr"]),
            "citations": [],
            "limitations": [reason],
            "warnings": [DEMO_WARNING],
        }
