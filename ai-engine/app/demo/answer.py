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

import logging
import re
import time

from app.contracts.internal import AnswerRequest
from app.demo.llm import LLMUnavailable, OllamaClient
from app.demo.retrieval import DemoRetrievalRepository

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
6. Réponds dans la langue demandée, en 150 mots au maximum, de façon claire. Tu n'es pas un avocat.
7. "used_sources" contient seulement les identifiants des sources réellement utilisées, par exemple ["S1", "S3"]."""
_SOURCE_GROUP = re.compile(r"\[\s*(S\d+(?:\s*[,;]\s*S\d+)*)\s*\]")
_SOURCE_LABEL = re.compile(r"S\d+")
_ARTICLE_MENTION = re.compile(r"(?i)\bart(?:icle|\.)\s*(premier|1er|\d+(?:\s*-\s*\d+)?)\b")


# Foreign jurisdictions named explicitly: the demo corpus only covers Haitian law.
_FOREIGN = re.compile(
    r"(?i)\b(france|français(?:e)?|canada|québec|quebec|canadien(?:ne)?|états[- ]unis|etats[- ]unis|usa|"
    r"américain(?:e)?|belgique|suisse|dominicaine|dominikani|lafrans|etazini|kanada)\b"
)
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


def _norm_article(value: str) -> str:
    value = re.sub(r"\s+", "", value.lower())
    return "1" if value in {"premier", "1er"} else value


class DemoAnswerService:
    def __init__(self, embedding_runtime, repository: DemoRetrievalRepository, llm: OllamaClient, *, candidates: int, top_k: int):
        self._embedding = embedding_runtime
        self._repository = repository
        self._llm = llm
        self._candidates = candidates
        self._top_k = top_k

    async def answer(self, request: AnswerRequest) -> dict:
        started = time.perf_counter()
        language = request.language
        corpora = [c for c in (request.corpora or []) if c != "GLOBAL_MULTI_CORPUS_RAG"]
        if _FOREIGN.search(request.question):
            return self._abstain(
                {"jurisdictions": ["HT"], "engine": "rag", "language": language, "search_mode": request.search_mode or "global",
                 "corpora_used": [], "processing": {"retrieval_mode": "hybrid_e5_fts_rrf_demo", "retrieved_documents": 0}},
                language,
                "La question vise le droit d'un autre pays ; le corpus de démonstration ne couvre que le droit haïtien.",
            )
        # The corpus is in French: a Haitian Creole question is translated for
        # retrieval only; the answer is still written in Creole.
        search_question = request.question
        if language == "ht":
            search_question = await self._translate_for_search(request.question)
        vector = await self._embedding.embed_query(search_question)
        passages = await self._repository.hybrid_search(
            search_question, vector, corpora, candidates=self._candidates, top_k=self._top_k
        )
        base = {
            "jurisdictions": ["HT"],
            "engine": "rag",
            "language": language,
            "search_mode": request.search_mode or "global",
            "corpora_used": sorted({p["corpus_id"] for p in passages}),
            "processing": {"retrieval_mode": "hybrid_e5_fts_rrf_demo", "retrieved_documents": len(passages)},
        }
        if not passages:
            return self._abstain(base, language, "Aucun passage pertinent n'a été retrouvé dans le corpus de démonstration.")

        labels = {f"S{i}": p for i, p in enumerate(passages, start=1)}
        context = "\n\n".join(
            f"[{label}] {p['document_title']} — {p['article_label']} (pages PDF {p['page_start']}-{p['page_end']})\n{p['content'][:1000]}"
            for label, p in labels.items()
        )
        target = "créole haïtien (kreyòl ayisyen)" if language == "ht" else "français"
        user = f"Question : {request.question}\n\nLangue de la réponse : {target}\n\nSources :\n{context}"
        try:
            output = await self._llm.generate_json(system=SYSTEM_PROMPT, user=user, schema=ANSWER_SCHEMA)
        except LLMUnavailable:
            raise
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

        # Renumber inline markers to the citation order shown by the frontend.
        order = {label: index for index, label in enumerate(used, start=1)}
        def renumber(match: re.Match) -> str:
            numbers = [str(order[label]) for label in _SOURCE_LABEL.findall(match.group(1)) if label in order]
            return f"[{', '.join(numbers)}]" if numbers else ""

        answer = _SOURCE_GROUP.sub(renumber, answer).strip()

        warnings: list = [DEMO_WARNING]
        if language == "ht" and looks_french(answer):
            translated = await self._translate_to_creole(answer)
            if translated is not None:
                answer = translated
                warnings.append({
                    "type": "machine_translation",
                    "message": "Réponse traduite automatiquement du français vers le créole haïtien ; traduction non relue.",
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
        for note in sorted({labels[label]["applicability_note"] for label in used}):
            limitations.append(note)

        citations = [
            {"source_id": labels[label]["chunk_id"], "relevance_score": round(min(1.0, labels[label]["rrf_score"] * 30), 3)}
            for label in used
        ]
        logger.info("demo_answer status=%s passages=%d cited=%d ms=%.0f model=%s",
                    status, len(passages), len(citations), (time.perf_counter() - started) * 1000, self._llm.model)
        return {**base, "status": status, "answer": answer, "citations": citations,
                "limitations": limitations, "warnings": warnings,
                "corpora_used": sorted({labels[label]["corpus_id"] for label in used})}

    async def _translate_to_creole(self, answer: str) -> str | None:
        """Second pass when the model answered in French to a Creole question.

        The translation is kept only if it preserves the citation markers and
        article numbers exactly; otherwise the French answer is returned.
        """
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
        if not translated or looks_french(translated):
            return None
        if sorted(_MARKER.findall(translated)) != sorted(_MARKER.findall(answer)):
            return None
        if sorted(_NUMBER.findall(translated)) != sorted(_NUMBER.findall(answer)):
            return None
        return translated

    async def _translate_for_search(self, question: str) -> str:
        output = await self._llm.generate_json(
            system="Traduis fidèlement la question du créole haïtien vers le français. Ne réponds pas à la question.",
            user=question,
            schema={"type": "object", "properties": {"french": {"type": "string"}}, "required": ["french"]},
            max_tokens=120,
        )
        french = str(output.get("french", "")).strip()
        return french or question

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
