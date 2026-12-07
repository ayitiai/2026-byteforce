"""Evidence validation with the Claude API (team prompt "Evidence Validation Engine" v1.0).

Runs after the hybrid search and before generation. The engine uses only part
of the evaluation, and code decides what it may change:

  * a passage rated NONE for relevance is removed from the generation context,
    unless the user named its article; if none is left, the engine abstains;
  * contradictions, coverage gaps and a human-review decision become warnings;
  * legal status, verification and eligibility always stay those of the
    engine's metadata (the demo corpus is never verified), whatever the model
    says; existing warnings are never removed.

Only the chunk ids the engine sent are accepted. Optional: off unless
AI_ENGINE_EVIDENCE_VALIDATION=claude and ANTHROPIC_API_KEY are set. Any failure
returns None and the passages are used as without it. Sent to Anthropic: the
question, the query understanding and the retrieved passages with their
metadata; no identity, no user document.
"""

from __future__ import annotations

import json
import logging
import os
import re
import time
from dataclasses import dataclass, field
from datetime import date
from typing import Literal

import anthropic
from pydantic import BaseModel

from app.claude.prompts import EVIDENCE_VALIDATION_CONTEXT, EVIDENCE_VALIDATION_PROMPT
from app.claude.query_understanding import DEFAULT_MODEL, QueryAnalysis

logger = logging.getLogger(__name__)

PASSAGE_CHARS = 1500
MAX_WARNINGS = 2

Decision = Literal["READY", "READY_WITH_LIMITATIONS", "NEEDS_MORE_RETRIEVAL", "PENDING_LEGAL_REVIEW", "BLOCKED"]
Coverage = Literal["COMPLETE", "PARTIAL", "INSUFFICIENT", "NONE", "CONFLICTED"]
Relevance = Literal["HIGH", "MEDIUM", "LOW", "NONE", "UNCERTAIN"]
Category = Literal["ACCEPTED_EVIDENCE", "CONTEXTUAL_EVIDENCE", "SECONDARY_EVIDENCE", "REJECTED_EVIDENCE", "PENDING_VALIDATION"]


class QuestionContext(BaseModel):
    reference_date: str
    jurisdiction: str
    legal_domains: list[str]
    legal_issues: list[str]


class ValidationSummary(BaseModel):
    decision: Decision
    can_answer: bool
    can_answer_fully: bool
    evidence_coverage: Coverage
    total_documents_examined: int
    accepted_evidence_count: int
    contextual_evidence_count: int
    rejected_evidence_count: int
    pending_validation_count: int


class DocumentIdentity(BaseModel):
    title: str
    document_type: str
    jurisdiction: str
    issuing_authority: str | None


class Provenance(BaseModel):
    classification: str
    verification_status: str
    integrity_status: str
    content_hash_verified_by_backend: bool


class LegalStatus(BaseModel):
    declared_status: str
    publication_date: str | None
    effective_from: str | None
    effective_to: str | None
    temporally_applicable: str


class Eligibility(BaseModel):
    rag_eligible: str
    eligibility_unchanged: bool


class RelevanceAssessment(BaseModel):
    level: Relevance
    supported_legal_issues: list[str]
    reason: str


class ContentIntegrity(BaseModel):
    passage_complete: str
    missing_context: list[str]
    requires_adjacent_chunks: bool


class EvidenceAssessment(BaseModel):
    document_id: str
    chunk_id: str
    document_identity: DocumentIdentity
    provenance: Provenance
    legal_status: LegalStatus
    eligibility: Eligibility
    relevance: RelevanceAssessment
    content_integrity: ContentIntegrity
    decision: Category
    authorized_use: list[str]
    limitations: list[str]
    rejection_reasons: list[str]


class EvidenceItem(BaseModel):
    document_id: str
    chunk_id: str
    article: str | None
    page: str | None
    jurisdiction: str
    legal_status: str
    supported_legal_issues: list[str]
    evidence_role: str
    reason: str


class RejectedEvidence(BaseModel):
    document_id: str
    chunk_id: str
    reason: str
    blocking: bool


class Conflict(BaseModel):
    conflict_type: str
    document_ids: list[str]
    chunk_ids: list[str]
    description: str
    resolution_status: str


class CoverageAnalysis(BaseModel):
    legal_issue: str
    coverage: Coverage
    supporting_evidence_ids: list[str]
    missing_evidence: list[str]


class EvidenceValidation(BaseModel):
    """Section 16 of the team prompt, as a strict schema."""

    module: Literal["evidence_validation"]
    version: str
    status: Literal["success", "error"]
    question_context: QuestionContext
    validation_summary: ValidationSummary
    evidence_assessments: list[EvidenceAssessment]
    accepted_evidence: list[EvidenceItem]
    contextual_evidence: list[EvidenceItem]
    secondary_evidence: list[EvidenceItem]
    rejected_evidence: list[RejectedEvidence]
    pending_validation: list[EvidenceItem]
    conflicts: list[Conflict]
    coverage_analysis: list[CoverageAnalysis]
    missing_sources: list[str]
    limitations: list[str]
    recommended_actions: list[str]
    next_module: str


@dataclass
class EvidenceOutcome:
    """What the engine takes from a validation, after code checks."""

    decision: str
    coverage: str
    irrelevant_chunk_ids: set[str] = field(default_factory=set)
    conflicts: list[str] = field(default_factory=list)
    missing: list[str] = field(default_factory=list)


_DIGITS = re.compile(r"\d+")
_COVERAGE_LABELS = {"PARTIAL": "partielle", "INSUFFICIENT": "insuffisante", "NONE": "nulle", "CONFLICTED": "contradictoire"}


def declared_status(passage: dict) -> str:
    """Legal status from the engine's own metadata, never from the model."""
    return "PUBLISHED_NOT_YET_EFFECTIVE" if passage.get("corpus_id") == "PENAL_RAG" else "UNVERIFIED"


def passage_record(passage: dict) -> dict:
    return {
        "document_id": passage.get("document_id"),
        "chunk_id": passage.get("chunk_id"),
        "title": passage.get("document_title"),
        "document_type": passage.get("document_type"),
        "corpus_id": passage.get("corpus_id"),
        "jurisdiction": "HT",
        "article": passage.get("article_label"),
        "article_number_status": passage.get("article_number_status"),
        "page": f"{passage.get('page_start')}-{passage.get('page_end')}",
        "legal_status": declared_status(passage),
        "verification_status": "NOT_VERIFIED",
        "rag_eligible": "TRUE",
        "content_hash_verified_by_backend": False,
        "applicability_note": passage.get("applicability_note"),
        "extraction_method": passage.get("extraction_method"),
        "text": str(passage.get("content", ""))[:PASSAGE_CHARS],
    }


def outcome_from(validation: EvidenceValidation, passages: list[dict], question: str) -> EvidenceOutcome:
    known = {p["chunk_id"] for p in passages}
    question_numbers = set(_DIGITS.findall(question))
    # A passage whose article the user named is never removed.
    named = {p["chunk_id"] for p in passages if p.get("article_number") and str(p["article_number"]) in question_numbers}
    irrelevant = {a.chunk_id for a in validation.evidence_assessments
                  if a.chunk_id in known and a.relevance.level == "NONE"} - named
    conflicts = [c.description.strip() for c in validation.conflicts
                 if c.description.strip() and set(c.chunk_ids) & known and c.conflict_type not in {"NONE", ""}]
    missing = [m.strip() for m in validation.missing_sources if m.strip()]
    return EvidenceOutcome(
        decision=validation.validation_summary.decision,
        coverage=validation.validation_summary.evidence_coverage,
        irrelevant_chunk_ids=irrelevant,
        conflicts=conflicts[:MAX_WARNINGS],
        missing=missing[:3],
    )


def evidence_warnings(outcome: EvidenceOutcome) -> list[dict]:
    warnings = [{"type": "contradiction", "message": f"Contrôle des preuves : {text}"} for text in outcome.conflicts]
    if outcome.coverage in _COVERAGE_LABELS:
        gap = f" Non couvert : {'; '.join(outcome.missing)}." if outcome.missing else ""
        warnings.append({"type": "evidence_coverage",
                         "message": f"Contrôle des preuves : couverture {_COVERAGE_LABELS[outcome.coverage]} de la question.{gap}"})
    if outcome.decision in {"PENDING_LEGAL_REVIEW", "BLOCKED"}:
        warnings.append({"type": "evidence_review",
                         "message": "Contrôle automatique des preuves : une vérification juridique humaine est nécessaire "
                                    "avant de s'appuyer sur cette réponse."})
    return warnings


class ClaudeEvidenceValidation:
    def __init__(self, client, *, model: str = DEFAULT_MODEL, effort: str = "low", timeout_seconds: float = 25.0) -> None:
        self._client = client
        self._model = model
        self._effort = effort
        self._timeout = timeout_seconds

    @classmethod
    def from_env(cls) -> "ClaudeEvidenceValidation | None":
        if os.getenv("AI_ENGINE_EVIDENCE_VALIDATION", "").strip().lower() != "claude":
            return None
        key = os.getenv("ANTHROPIC_API_KEY", "").strip()
        if not key:
            logger.warning("evidence_validation_disabled reason=missing_api_key")
            return None
        timeout = float(os.getenv("AI_ENGINE_EVIDENCE_TIMEOUT_SECONDS", "25"))
        client = anthropic.AsyncAnthropic(api_key=key, timeout=timeout,
                                          max_retries=int(os.getenv("AI_ENGINE_CLAUDE_MAX_RETRIES", "1")))
        return cls(client, model=os.getenv("AI_ENGINE_EVIDENCE_MODEL", os.getenv("AI_ENGINE_CLAUDE_MODEL", DEFAULT_MODEL)),
                   effort=os.getenv("AI_ENGINE_CLAUDE_EFFORT", "low"), timeout_seconds=timeout)

    @property
    def model(self) -> str:
        return self._model

    async def validate(self, question: str, passages: list[dict], *, analysis: QueryAnalysis | None = None,
                       today: date | None = None) -> EvidenceOutcome | None:
        if not passages:
            return None
        reference = (today or date.today()).isoformat()
        corpus_metadata = {
            "CONSTITUTIONAL_RAG": "Constitution haïtienne de 1987, texte d'origine (loi constitutionnelle de 2011 non indexée)",
            "PENAL_RAG": "Code pénal haïtien de 2020 : décret publié, non en vigueur",
            "language": "fr", "jurisdiction": "HT",
        }
        user = (
            f"USER QUESTION:\n{question}\n\n"
            f"QUERY ANALYSIS:\n{analysis.model_dump_json() if analysis is not None else '(non disponible)'}\n\n"
            f"REFERENCE DATE:\n{reference}\n\n"
            f"RETRIEVAL RESULTS:\n{json.dumps([passage_record(p) for p in passages], ensure_ascii=False)}\n\n"
            f"CORPUS METADATA:\n{json.dumps(corpus_metadata, ensure_ascii=False)}\n\n"
            "LEGAL VALIDATION REGISTRY:\n(aucun : corpus de démonstration non vérifié juridiquement)\n\n"
            "RAG CONFIGURATION:\n{\"retrieval\": \"hybrid E5 + full text + RRF\", \"eligibility\": \"demo corpus only\"}\n\n"
            "PREVIOUS CONVERSATION CONTEXT:\n(aucun)"
        )
        started = time.perf_counter()
        try:
            response = await self._client.beta.messages.parse(
                model=self._model,
                max_tokens=8000,
                # Refusals are re-run server-side on the model Anthropic routes them to.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                system=[{"type": "text", "text": f"{EVIDENCE_VALIDATION_PROMPT}\n\n{EVIDENCE_VALIDATION_CONTEXT}",
                         "cache_control": {"type": "ephemeral"}}],
                messages=[{"role": "user", "content": user}],
                output_config={"effort": self._effort},
                output_format=EvidenceValidation,
                timeout=self._timeout,
            )
        except (anthropic.APIError, ValueError) as exc:
            # Class and status only: an error body may echo the request.
            status = getattr(exc, "status_code", "")
            logger.warning("evidence_validation_failed error=%s%s ms=%d", type(exc).__name__,
                           f":{status}" if status else "", (time.perf_counter() - started) * 1000)
            return None
        ms = (time.perf_counter() - started) * 1000
        parsed = response.parsed_output
        if response.stop_reason != "end_turn" or parsed is None or parsed.status != "success":
            logger.warning("evidence_validation_unusable stop=%s ms=%d", response.stop_reason, ms)
            return None
        outcome = outcome_from(parsed, passages, question)
        logger.info(
            "evidence_validation model=%s ms=%d in=%s out=%s decision=%s coverage=%s passages=%d removed=%d conflicts=%d",
            response.model, ms, response.usage.input_tokens, response.usage.output_tokens, outcome.decision,
            outcome.coverage, len(passages), len(outcome.irrelevant_chunk_ids), len(outcome.conflicts),
        )
        return outcome
