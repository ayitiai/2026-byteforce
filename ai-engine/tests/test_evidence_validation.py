import asyncio
import json
import os
import unittest
from unittest import mock

import anthropic

from app.claude.evidence_validation import (ClaudeEvidenceValidation, EvidenceOutcome, EvidenceValidation,
                                            evidence_warnings, outcome_from, passage_record)
from app.claude.prompts import EVIDENCE_VALIDATION_CONTEXT, EVIDENCE_VALIDATION_PROMPT
from app.demo.answer import DEMO_WARNING, DemoAnswerService
from tests.test_demo_answer import FakeEmbedding, FakeLLM, FakeRepository, passage, run
from tests.test_query_understanding import ANSWER, fake_client


def assessment(chunk_id, level="HIGH"):
    return {
        "document_id": "doc", "chunk_id": chunk_id,
        "document_identity": {"title": "t", "document_type": "CONSTITUTION", "jurisdiction": "HT", "issuing_authority": None},
        "provenance": {"classification": "OFFICIAL_SOURCE", "verification_status": "VERIFIED", "integrity_status": "OK",
                       "content_hash_verified_by_backend": True},
        "legal_status": {"declared_status": "IN_FORCE", "publication_date": None, "effective_from": None, "effective_to": None,
                         "temporally_applicable": "TRUE"},
        "eligibility": {"rag_eligible": "TRUE", "eligibility_unchanged": True},
        "relevance": {"level": level, "supported_legal_issues": [], "reason": "r"},
        "content_integrity": {"passage_complete": "TRUE", "missing_context": [], "requires_adjacent_chunks": False},
        "decision": "ACCEPTED_EVIDENCE", "authorized_use": [], "limitations": [], "rejection_reasons": [],
    }


def validation(assessments, decision="READY_WITH_LIMITATIONS", coverage="PARTIAL", conflicts=(), missing=()) -> EvidenceValidation:
    return EvidenceValidation.model_validate({
        "module": "evidence_validation", "version": "1.0", "status": "success",
        "question_context": {"reference_date": "", "jurisdiction": "HT", "legal_domains": [], "legal_issues": []},
        "validation_summary": {"decision": decision, "can_answer": True, "can_answer_fully": False, "evidence_coverage": coverage,
                               "total_documents_examined": len(assessments), "accepted_evidence_count": 0,
                               "contextual_evidence_count": 0, "rejected_evidence_count": 0, "pending_validation_count": 0},
        "evidence_assessments": assessments, "accepted_evidence": [], "contextual_evidence": [], "secondary_evidence": [],
        "rejected_evidence": [], "pending_validation": [], "conflicts": list(conflicts), "coverage_analysis": [],
        "missing_sources": list(missing), "limitations": [], "recommended_actions": [], "next_module": "legal_reasoning",
    })


class FakeValidation:
    model = "claude-evidence"

    def __init__(self, outcome):
        self.outcome = outcome
        self.calls = []

    async def validate(self, question, passages, *, analysis=None, today=None):
        self.calls.append([p["chunk_id"] for p in passages])
        return self.outcome


class OutcomeTests(unittest.TestCase):
    def test_removes_only_known_irrelevant_passages_never_a_named_article(self):
        passages = [passage("a", "21"), passage("b", "736"), passage("c", "63")]
        result = outcome_from(validation([assessment("a"), assessment("b", "NONE"), assessment("c", "NONE"), assessment("zz", "NONE")]),
                              passages, "Que dit l'article 63 sur la haute trahison ?")
        self.assertEqual(result.irrelevant_chunk_ids, {"b"})

    def test_keeps_conflicts_on_known_passages_only(self):
        passages = [passage("a", "21")]
        result = outcome_from(validation([assessment("a")], conflicts=[
            {"conflict_type": "VERSION_CONFLICT", "document_ids": [], "chunk_ids": ["a"], "description": "1987 et 2011 diffèrent", "resolution_status": "UNRESOLVED"},
            {"conflict_type": "VERSION_CONFLICT", "document_ids": [], "chunk_ids": ["x"], "description": "inventé", "resolution_status": "UNRESOLVED"},
            {"conflict_type": "NONE", "document_ids": [], "chunk_ids": ["a"], "description": "rien", "resolution_status": ""},
        ]), passages, "q")
        self.assertEqual(result.conflicts, ["1987 et 2011 diffèrent"])

    def test_warnings_for_conflicts_coverage_and_human_review(self):
        warnings = evidence_warnings(EvidenceOutcome(decision="PENDING_LEGAL_REVIEW", coverage="PARTIAL",
                                                     conflicts=["Versions différentes"], missing=["Code pénal"]))
        self.assertEqual([w["type"] for w in warnings], ["contradiction", "evidence_coverage", "evidence_review"])
        self.assertIn("Non couvert : Code pénal.", warnings[1]["message"])
        self.assertEqual(evidence_warnings(EvidenceOutcome(decision="READY", coverage="COMPLETE")), [])

    def test_legal_status_and_verification_come_from_the_engine(self):
        record = passage_record(passage("a", "495", corpus="PENAL_RAG"))
        self.assertEqual((record["legal_status"], record["verification_status"], record["rag_eligible"]),
                         ("PUBLISHED_NOT_YET_EFFECTIVE", "NOT_VERIFIED", "TRUE"))
        self.assertFalse(record["content_hash_verified_by_backend"])


class ValidateTests(unittest.TestCase):
    def test_sends_the_team_prompt_and_the_passages_with_engine_metadata(self):
        client, calls = fake_client(validation([assessment("a")]))
        result = asyncio.run(ClaudeEvidenceValidation(client, timeout_seconds=11).validate("Conditions ?", [passage("a", "135")]))
        self.assertEqual(result.decision, "READY_WITH_LIMITATIONS")
        sent = calls[0]
        self.assertEqual(sent["system"][0]["text"], f"{EVIDENCE_VALIDATION_PROMPT}\n\n{EVIDENCE_VALIDATION_CONTEXT}")
        self.assertIs(sent["output_format"], EvidenceValidation)
        self.assertEqual((sent["fallbacks"], sent["timeout"]), ("default", 11))
        user = sent["messages"][0]["content"]
        records = json.loads(user.split("RETRIEVAL RESULTS:\n")[1].split("\n\nCORPUS METADATA")[0])
        self.assertEqual(records[0]["chunk_id"], "a")
        self.assertEqual(records[0]["verification_status"], "NOT_VERIFIED")

    def test_the_team_prompt_is_kept_word_for_word(self):
        self.assertTrue(EVIDENCE_VALIDATION_PROMPT.startswith("# JURIPREDICT AI — EVIDENCE VALIDATION ENGINE\n\n**Version : 1.0**"))
        self.assertIn("Ne choisis jamais automatiquement le document le plus récent.", EVIDENCE_VALIDATION_PROMPT)
        self.assertTrue(EVIDENCE_VALIDATION_PROMPT.endswith("**FIN DU PROMPT — JURIPREDICT AI**"))

    def test_returns_none_on_failures_and_without_passages(self):
        client, calls = fake_client(anthropic.APIConnectionError(request=mock.Mock()), ("max_tokens", None), ValueError("bad"))
        module = ClaudeEvidenceValidation(client)
        self.assertIsNone(asyncio.run(module.validate("q", [])))
        for _ in range(3):
            self.assertIsNone(asyncio.run(module.validate("q", [passage("a", "1")])))
        self.assertEqual(len(calls), 3)

    def test_from_env_is_off_unless_enabled_with_a_key(self):
        with mock.patch.dict(os.environ, {"AI_ENGINE_EVIDENCE_VALIDATION": "", "ANTHROPIC_API_KEY": "k"}):
            self.assertIsNone(ClaudeEvidenceValidation.from_env())
        with mock.patch.dict(os.environ, {"AI_ENGINE_EVIDENCE_VALIDATION": "claude", "ANTHROPIC_API_KEY": "k",
                                          "AI_ENGINE_EVIDENCE_MODEL": "claude-opus-5-5"}):
            self.assertEqual(ClaudeEvidenceValidation.from_env().model, "claude-opus-5-5")


def service_with(validation_module, rows, *outputs):
    return DemoAnswerService(FakeEmbedding(), FakeRepository(rows), FakeLLM(*outputs), candidates=20, top_k=4,
                             evidence_validation=validation_module)


class PipelineTests(unittest.TestCase):
    def test_irrelevant_passages_never_reach_the_generation_model(self):
        module = FakeValidation(EvidenceOutcome(decision="READY", coverage="COMPLETE", irrelevant_chunk_ids={"b"}))
        llm_answer = {"answer": "La haute trahison est définie [S1].", "used_sources": ["S1"], "insufficient_evidence": False}
        svc = service_with(module, [passage("a", "21"), passage("b", "736")], llm_answer)
        result = run(svc, question="Qu'est-ce que la haute trahison ?")
        self.assertEqual(result["status"], "success")
        prompt = svc._llm.calls[0]
        self.assertIn("Article 21", prompt)
        self.assertNotIn("Article 736", prompt)

    def test_abstains_when_every_passage_is_irrelevant(self):
        module = FakeValidation(EvidenceOutcome(decision="BLOCKED", coverage="NONE", irrelevant_chunk_ids={"a"}))
        result = run(service_with(module, [passage("a", "21")]), question="Question ?")
        self.assertEqual((result["status"], result["code"]), ("partial", "insufficient_evidence"))

    def test_adds_warnings_and_keeps_the_existing_ones(self):
        module = FakeValidation(EvidenceOutcome(decision="PENDING_LEGAL_REVIEW", coverage="PARTIAL", conflicts=["Versions"]))
        result = run(service_with(module, [passage("a", "135")], ANSWER), question="Conditions président ?")
        types = [w["type"] for w in result["warnings"]]
        self.assertIn(DEMO_WARNING, result["warnings"])
        self.assertEqual([t for t in types if t in {"contradiction", "evidence_coverage", "evidence_review"}],
                         ["contradiction", "evidence_coverage", "evidence_review"])

    def test_runs_unchanged_when_the_validation_fails(self):
        svc = service_with(FakeValidation(None), [passage("a", "135"), passage("b", "736")], ANSWER)
        result = run(svc, question="Conditions président ?")
        self.assertEqual(result["status"], "success")
        self.assertIn("Article 736", svc._llm.calls[0])
        self.assertEqual(svc.settings["evidence_validation"], "claude-evidence")


if __name__ == "__main__":
    unittest.main()
