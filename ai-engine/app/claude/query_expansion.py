"""Retrieval query expansion with the Claude API (team prompt "Retrieval Query Expansion Engine" v1.0).

Runs after the query understanding and before the hybrid search. Its queries
are added to the engine's own search plan (app/demo/query_expansion.py): the
plan's first queries stay the ones the user's wording produces, and expansion
queries only widen the search. They are never shown and never reach the
generation model.

What code enforces, whatever the model returned:
  * ORIGINAL_QUERY entries are dropped (the question is already searched as is);
  * a query containing a number absent from the question is dropped (no
    invented article number);
  * duplicates are dropped, each query is capped, and the plan keeps at most
    8 queries in all;
  * proposed filters (jurisdiction, status, eligibility) are only logged: the
    engine applies its own.

Optional: off unless AI_ENGINE_QUERY_EXPANSION=claude and ANTHROPIC_API_KEY are
set. Any failure returns None and the plan is built as without it. Sent to
Anthropic: the question, its language, today's date and the query
understanding; no identity, no document, no corpus passage.
"""

from __future__ import annotations

import json
import logging
import os
import re
import time
from datetime import date
from typing import Literal

import anthropic
from pydantic import BaseModel

from app.claude.prompts import QUERY_EXPANSION_CONTEXT, QUERY_EXPANSION_PROMPT
from app.claude.query_understanding import DEFAULT_MODEL, QueryAnalysis

logger = logging.getLogger(__name__)

MAX_QUERIES = 6
MAX_QUERY_CHARS = 300

QueryType = Literal[
    "ORIGINAL_QUERY", "SEMANTIC_QUERY", "LEXICAL_QUERY", "CONCEPT_QUERY",
    "LEGAL_TERMINOLOGY_QUERY", "SUBQUESTION_QUERY", "MULTILINGUAL_QUERY",
]
Level = Literal["high", "medium", "low"]


class ExpansionLanguage(BaseModel):
    original: str
    additional_languages: list[str]


class LegalConcepts(BaseModel):
    primary: list[str]
    secondary: list[str]
    related: list[str]
    excluded: list[str]


class SearchQuery(BaseModel):
    query_id: str
    query: str
    query_type: QueryType
    language: str
    search_target: list[Literal["lexical", "semantic"]]
    priority: Level
    purpose: str


class SubQuestion(BaseModel):
    id: str
    question: str
    legal_concepts: list[str]
    search_required: bool


class LegalReferences(BaseModel):
    explicit_references: list[str]
    unverified_references: list[str]


class SearchFilters(BaseModel):
    jurisdiction: str
    legal_domains: list[str]
    document_types: list[str]
    reference_date: str
    temporal_scope: str
    proposed_status_filters: list[str]


class QualityControl(BaseModel):
    semantic_coverage: Level
    lexical_coverage: Level
    multilingual_coverage: Level
    duplicate_queries_detected: bool
    potential_ambiguities: list[str]
    warnings: list[str]


class RetrievalConfiguration(BaseModel):
    use_lexical_search: bool
    use_semantic_search: bool
    use_rrf: bool
    embedding_model: str
    top_k: int | None


class QueryExpansion(BaseModel):
    """Section 14 of the team prompt, as a strict schema."""

    module: Literal["retrieval_query_expansion"]
    version: str
    status: Literal["success", "error"]
    original_query: str
    language: ExpansionLanguage
    search_objective: str
    legal_concepts: LegalConcepts
    search_queries: list[SearchQuery]
    subquestions: list[SubQuestion]
    legal_references: LegalReferences
    search_filters: SearchFilters
    quality_control: QualityControl
    retrieval_configuration: RetrievalConfiguration
    recommended_next_module: str


_DIGITS = re.compile(r"\d+")


def sanitize(expansion: QueryExpansion, question: str) -> QueryExpansion:
    """Keeps only the queries the engine may search (see the module docstring)."""
    question_numbers = set(_DIGITS.findall(question))
    kept: list[SearchQuery] = []
    seen = {" ".join(question.split()).casefold()}
    for item in expansion.search_queries:
        text = " ".join(item.query.split())[:MAX_QUERY_CHARS]
        if item.query_type == "ORIGINAL_QUERY" or not text or text.casefold() in seen:
            continue
        if not set(_DIGITS.findall(text)) <= question_numbers:
            continue
        seen.add(text.casefold())
        kept.append(item.model_copy(update={"query": text}))
    return expansion.model_copy(update={"original_query": question, "search_queries": kept[:MAX_QUERIES]})


class ClaudeQueryExpansion:
    def __init__(self, client, *, model: str = DEFAULT_MODEL, effort: str = "low", timeout_seconds: float = 15.0) -> None:
        self._client = client
        self._model = model
        self._effort = effort
        self._timeout = timeout_seconds

    @classmethod
    def from_env(cls) -> "ClaudeQueryExpansion | None":
        if os.getenv("AI_ENGINE_QUERY_EXPANSION", "").strip().lower() != "claude":
            return None
        key = os.getenv("ANTHROPIC_API_KEY", "").strip()
        if not key:
            logger.warning("query_expansion_disabled reason=missing_api_key")
            return None
        timeout = float(os.getenv("AI_ENGINE_CLAUDE_TIMEOUT_SECONDS", "15"))
        client = anthropic.AsyncAnthropic(api_key=key, timeout=timeout,
                                          max_retries=int(os.getenv("AI_ENGINE_CLAUDE_MAX_RETRIES", "1")))
        return cls(client, model=os.getenv("AI_ENGINE_CLAUDE_MODEL", DEFAULT_MODEL),
                   effort=os.getenv("AI_ENGINE_CLAUDE_EFFORT", "low"), timeout_seconds=timeout)

    @property
    def model(self) -> str:
        return self._model

    async def expand(self, question: str, *, language: str, analysis: QueryAnalysis | None = None,
                     corpora: list[str] | None = None, today: date | None = None) -> QueryExpansion | None:
        if not question.strip():
            return None
        current = (today or date.today()).isoformat()
        search_configuration = {"hybrid": "lexical (PostgreSQL full text, French) + E5 multilingual-e5-small + RRF",
                                "max_queries": 8, "jurisdiction": "HT"}
        corpus_metadata = {"corpora": corpora or ["CONSTITUTIONAL_RAG", "PENAL_RAG"], "language": "fr",
                           "documents": ["Constitution 1987 (texte d'origine)", "Code pénal 2020 (non en vigueur)"]}
        user = (
            f"USER QUESTION:\n{question}\n\n"
            f"QUERY UNDERSTANDING:\n{analysis.model_dump_json() if analysis is not None else '(non disponible)'}\n\n"
            f"CONVERSATION CONTEXT:\n(aucun)\n\nCURRENT DATE:\n{current}\n\n"
            f"SEARCH CONFIGURATION:\n{json.dumps(search_configuration, ensure_ascii=False)}\n\n"
            f"AVAILABLE CORPUS METADATA:\n{json.dumps(corpus_metadata, ensure_ascii=False)}\n\n"
            f"USER LANGUAGE:\n{language}"
        )
        started = time.perf_counter()
        try:
            response = await self._client.beta.messages.parse(
                model=self._model,
                max_tokens=4000,
                # Refusals are re-run server-side on the model Anthropic routes them to.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                system=[{"type": "text", "text": f"{QUERY_EXPANSION_PROMPT}\n\n{QUERY_EXPANSION_CONTEXT}",
                         "cache_control": {"type": "ephemeral"}}],
                messages=[{"role": "user", "content": user}],
                output_config={"effort": self._effort},
                output_format=QueryExpansion,
                timeout=self._timeout,
            )
        except (anthropic.APIError, ValueError) as exc:
            # Class and status only: an error body may echo the request.
            status = getattr(exc, "status_code", "")
            logger.warning("query_expansion_failed error=%s%s ms=%d", type(exc).__name__,
                           f":{status}" if status else "", (time.perf_counter() - started) * 1000)
            return None
        ms = (time.perf_counter() - started) * 1000
        parsed = response.parsed_output
        if response.stop_reason != "end_turn" or parsed is None or parsed.status != "success":
            logger.warning("query_expansion_unusable stop=%s ms=%d", response.stop_reason, ms)
            return None
        expansion = sanitize(parsed, question)
        logger.info(
            "query_expansion model=%s ms=%d in=%s out=%s proposed=%d kept=%d types=%s proposed_filters=%s",
            response.model, ms, response.usage.input_tokens, response.usage.output_tokens, len(parsed.search_queries),
            len(expansion.search_queries), ",".join(q.query_type for q in expansion.search_queries) or "-",
            parsed.search_filters.jurisdiction,
        )
        return expansion
