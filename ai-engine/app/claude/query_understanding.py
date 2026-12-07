"""Query understanding with the Claude API (team prompt "Query Understanding Engine" v1.0).

Runs before retrieval and turns the user's question into a structured analysis
(intent, domain, jurisdiction, facts, legal issues, ambiguities, retrieval
preparation). The engine uses it only for three things:

  * search hints: French legal concepts, explicit references and sub-questions
    are added to the existing search plan (never replace the user's wording,
    never shown, never given to the generation model);
  * a clarification question, when the analysis says the search cannot be
    prepared without it;
  * an early abstention when the question explicitly targets another country.

Optional: off unless AI_ENGINE_QUERY_UNDERSTANDING=claude and ANTHROPIC_API_KEY
are set. Any failure (timeout, refusal, invalid output) returns None and the
engine runs exactly as without it. Sent to Anthropic: the question, its
language and today's date; no identity, no document, no corpus passage. The key
is never logged; logs carry intent, domains, flags, tokens and latency, never
the question.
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

from app.claude.prompts import QUERY_UNDERSTANDING_CONTEXT, QUERY_UNDERSTANDING_PROMPT

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "claude-sonnet-5-5"
MAX_CONCEPTS = 8
MAX_SUB_QUESTIONS = 4
MAX_HINT_CHARS = 200

Intent = Literal[
    "LEGAL_INFORMATION", "ARTICLE_LOOKUP", "LEGAL_EXPLANATION", "CASE_ANALYSIS", "PROCEDURE_GUIDANCE",
    "LEGAL_DOCUMENT_ANALYSIS", "LEGAL_DRAFTING", "COMPARATIVE_LAW", "LEGAL_DEFINITION", "LEGAL_RESEARCH", "OTHER",
]
Domain = Literal[
    "CONSTITUTIONAL_LAW", "CRIMINAL_LAW", "CIVIL_LAW", "COMMERCIAL_LAW", "ADMINISTRATIVE_LAW", "LABOR_LAW",
    "FAMILY_LAW", "PROPERTY_LAW", "TAX_LAW", "PROCEDURAL_LAW", "HUMAN_RIGHTS", "INTERNATIONAL_LAW", "OTHER",
]
Jurisdiction = Literal["HT", "FR", "US", "DO", "INTERNATIONAL", "UNKNOWN"]


class DetectedLanguage(BaseModel):
    detected: str
    confidence: float


class IntentAnalysis(BaseModel):
    primary: Intent
    secondary: list[Intent]
    confidence: float


class JurisdictionAnalysis(BaseModel):
    primary: Jurisdiction
    secondary: list[Jurisdiction]
    explicitly_specified: bool
    inference_basis: str
    confidence: float


class TemporalContext(BaseModel):
    current_date: str
    facts_date: str | None
    reference_date: str
    requested_period: str
    temporal_analysis_required: bool


class RelevantFacts(BaseModel):
    facts_provided: list[str]
    facts_inferred: list[str]
    unknown_facts: list[str]


class Clarification(BaseModel):
    required: bool
    question: str | None
    reason: str | None


class RetrievalPreparation(BaseModel):
    search_required: bool
    jurisdiction_filter: str
    temporal_filter: str
    primary_concepts: list[str]
    secondary_concepts: list[str]
    explicit_legal_references: list[str]
    sub_questions: list[str]


class QueryAnalysis(BaseModel):
    """Section 13 of the team prompt, as a strict schema."""

    module: Literal["query_understanding"]
    version: str
    status: Literal["success", "error"]
    original_question: str
    normalized_question: str
    language: DetectedLanguage
    intent: IntentAnalysis
    jurisdiction: JurisdictionAnalysis
    legal_domain: list[Domain]
    temporal_context: TemporalContext
    relevant_facts: RelevantFacts
    legal_issues: list[str]
    legal_concepts: list[str]
    ambiguities: list[str]
    missing_information: list[str]
    clarification: Clarification
    retrieval_preparation: RetrievalPreparation
    recommended_next_module: str


_DIGITS = re.compile(r"\d+")


def _referenced_in(reference: str, question: str) -> bool:
    """An explicit legal reference must really be in the question (never fabricated)."""
    numbers = _DIGITS.findall(reference)
    if numbers:
        return all(number in _DIGITS.findall(question) for number in numbers)
    return reference.strip().casefold() in question.casefold()


def _hints(values: list[str], limit: int) -> list[str]:
    seen: list[str] = []
    for value in values:
        value = " ".join(value.split())[:MAX_HINT_CHARS]
        if value and value.casefold() not in (s.casefold() for s in seen):
            seen.append(value)
    return seen[:limit]


def sanitize(analysis: QueryAnalysis, question: str, today: str) -> QueryAnalysis:
    """What code enforces, whatever the model returned."""
    prep = analysis.retrieval_preparation
    clarification = analysis.clarification
    asks = clarification.required and bool(clarification.question and clarification.question.strip())
    return analysis.model_copy(update={
        # The question and the date come from the system, never from the model.
        "original_question": question,
        "temporal_context": analysis.temporal_context.model_copy(update={"current_date": today}),
        "clarification": clarification.model_copy(update={"required": asks, "question": clarification.question if asks else None}),
        "retrieval_preparation": prep.model_copy(update={
            "primary_concepts": _hints(prep.primary_concepts, MAX_CONCEPTS),
            "secondary_concepts": _hints(prep.secondary_concepts, MAX_CONCEPTS),
            "sub_questions": _hints(prep.sub_questions, MAX_SUB_QUESTIONS),
            "explicit_legal_references": [r for r in _hints(prep.explicit_legal_references, MAX_CONCEPTS) if _referenced_in(r, question)],
        }),
    })


class ClaudeQueryUnderstanding:
    def __init__(self, client, *, model: str = DEFAULT_MODEL, effort: str = "low",
                 timeout_seconds: float = 15.0, clarification: bool = True) -> None:
        self._client = client
        self._model = model
        self._effort = effort
        self._timeout = timeout_seconds
        self.clarification_enabled = clarification

    @classmethod
    def from_env(cls) -> "ClaudeQueryUnderstanding | None":
        if os.getenv("AI_ENGINE_QUERY_UNDERSTANDING", "").strip().lower() != "claude":
            return None
        key = os.getenv("ANTHROPIC_API_KEY", "").strip()
        if not key:
            logger.warning("query_understanding_disabled reason=missing_api_key")
            return None
        timeout = float(os.getenv("AI_ENGINE_CLAUDE_TIMEOUT_SECONDS", "15"))
        client = anthropic.AsyncAnthropic(api_key=key, timeout=timeout,
                                          max_retries=int(os.getenv("AI_ENGINE_CLAUDE_MAX_RETRIES", "1")))
        return cls(
            client,
            model=os.getenv("AI_ENGINE_CLAUDE_MODEL", DEFAULT_MODEL),
            effort=os.getenv("AI_ENGINE_CLAUDE_EFFORT", "low"),
            timeout_seconds=timeout,
            clarification=os.getenv("AI_ENGINE_QUERY_CLARIFICATION", "true").strip().lower() != "false",
        )

    @property
    def model(self) -> str:
        return self._model

    async def analyze(self, question: str, *, language: str, today: date | None = None) -> QueryAnalysis | None:
        if not question.strip():
            return None
        current = (today or date.today()).isoformat()
        configuration = {
            "jurisdictions_indexed": ["HT"],
            "corpora": ["Constitution 1987 (texte d'origine)", "Code pénal 2020 (non en vigueur)"],
            "corpus_language": "fr",
            "interface_languages": ["fr", "ht"],
        }
        user = (
            f"USER QUESTION:\n{question}\n\nCURRENT DATE:\n{current}\n\nCONVERSATION CONTEXT:\n(aucun)\n\n"
            f"USER LANGUAGE:\n{language}\n\nSYSTEM CONFIGURATION:\n{json.dumps(configuration, ensure_ascii=False)}"
        )
        started = time.perf_counter()
        try:
            response = await self._client.beta.messages.parse(
                model=self._model,
                max_tokens=4000,
                # Refusals are re-run server-side on the model Anthropic routes them to.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                system=[{"type": "text", "text": f"{QUERY_UNDERSTANDING_PROMPT}\n\n{QUERY_UNDERSTANDING_CONTEXT}",
                         "cache_control": {"type": "ephemeral"}}],
                messages=[{"role": "user", "content": user}],
                output_config={"effort": self._effort},
                output_format=QueryAnalysis,
                timeout=self._timeout,
            )
        except (anthropic.APIError, ValueError) as exc:
            # Class and status only: an error body may echo the request.
            status = getattr(exc, "status_code", "")
            logger.warning("query_understanding_failed error=%s%s ms=%d", type(exc).__name__,
                           f":{status}" if status else "", (time.perf_counter() - started) * 1000)
            return None
        ms = (time.perf_counter() - started) * 1000
        parsed = response.parsed_output
        if response.stop_reason != "end_turn" or parsed is None or parsed.status != "success":
            logger.warning("query_understanding_unusable stop=%s ms=%d", response.stop_reason, ms)
            return None
        analysis = sanitize(parsed, question, current)
        logger.info(
            "query_understanding model=%s ms=%d in=%s out=%s intent=%s domains=%s jurisdiction=%s explicit=%s "
            "clarification=%s concepts=%d sub_questions=%d references=%d",
            response.model, ms, response.usage.input_tokens, response.usage.output_tokens, analysis.intent.primary,
            ",".join(analysis.legal_domain) or "-", analysis.jurisdiction.primary, analysis.jurisdiction.explicitly_specified,
            analysis.clarification.required, len(analysis.retrieval_preparation.primary_concepts),
            len(analysis.retrieval_preparation.sub_questions), len(analysis.retrieval_preparation.explicit_legal_references),
        )
        return analysis
