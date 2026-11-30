import unittest
from copy import deepcopy
from datetime import date, datetime, timezone
import json
from uuid import UUID, uuid4

from pydantic import ValidationError

from app.legal_metadata.lifecycle import DocumentLifecycle, transition_document
from app.legal_metadata.models import (
    ChunkProvenanceV1,
    EmbeddingProvenanceV1,
    ExtractionMethod,
    LegalLanguage,
    LegalDocumentMetadataV1,
    ReviewDecision,
    chunk_is_eligible,
    embedding_is_current,
)


SOURCE_HASH = "a" * 64
CHUNK_HASH = "b" * 64
NOW = datetime(2026, 11, 30, tzinfo=timezone.utc)


def evidence(subject_hash=SOURCE_HASH):
    return {"kind": "review_report", "reference": "test-only://review/1", "subject_sha256": subject_hash}


def review(status="approved", reason=None):
    if status == "pending":
        return {"status": status, "reviewer_id": None, "reviewed_at": None, "evidence": [], "rejection_reason": None}
    return {
        "status": status,
        "reviewer_id": "synthetic-qualified-reviewer",
        "reviewed_at": NOW,
        "evidence": [evidence()],
        "rejection_reason": reason,
    }


def metadata_dict():
    return {
        "schema_version": "legal-document-metadata/v1",
        "provenance": {
            "source_identifier": "synthetic-test-source-v1",
            "official_source_url": "https://example.invalid/legal/source",
            "issuing_institution": "Synthetic test authority",
            "document_title": "[SYNTHETIC TEST FIXTURE]",
            "original_filename": "synthetic.pdf",
            "source_sha256": SOURCE_HASH,
            "acquisition_date": date(2026, 11, 1),
            "verification_status": "verified",
            "verification_evidence": [evidence()],
            "verification_reviewer_id": "synthetic-provenance-reviewer",
            "verification_reviewed_at": NOW,
            "verification_rejection_reason": None,
            "document_version": "synthetic-v1",
        },
        "applicability": {
            "jurisdiction": "HT",
            "document_type": "law",
            "publication_date": date(2026, 10, 1),
            "effective_date": date(2026, 10, 1),
            "repeal_date": None,
            "legal_status": "in_force",
            "review": review(),
            "amendment_relationships": [],
            "supersession_relationships": [],
            "consolidation_status": "separate_act",
        },
        "extraction": {
            "extraction_status": "completed",
            "ocr_status": "not_required",
            "ocr_review": review("pending"),
            "extraction_review": review(),
            "language": "fr",
            "language_detail": None,
            "page_count": 3,
            "segmentation_status": "completed",
            "chunk_review": review(),
        },
        "eligibility": {
            "rag_eligible": True,
            "decision": "eligible",
            "reviewer_id": "synthetic-rag-reviewer",
            "decided_at": NOW,
            "evidence": [evidence()],
            "rejection_reason": None,
        },
    }


def valid_metadata():
    return parse_metadata(metadata_dict())


def parse_metadata(raw):
    def encode(value):
        if isinstance(value, (date, datetime)):
            return value.isoformat()
        raise TypeError(type(value).__name__)
    return LegalDocumentMetadataV1.model_validate_json(json.dumps(raw, default=encode))


def review_model(status="approved"):
    return ReviewDecision.model_validate_json(json.dumps(review(status), default=lambda value: value.isoformat()))


class LegalMetadataContractTests(unittest.TestCase):
    def test_missing_provenance_is_rejected(self):
        raw = metadata_dict()
        del raw["provenance"]
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_invalid_source_sha256_is_rejected(self):
        raw = metadata_dict()
        raw["provenance"]["source_sha256"] = "synthetic-invalid-hash"
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_unverified_source_cannot_be_rag_eligible(self):
        raw = metadata_dict()
        raw["provenance"].update(
            verification_status="pending", verification_evidence=[],
            verification_reviewer_id=None, verification_reviewed_at=None,
        )
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_pending_legal_review_cannot_be_rag_eligible(self):
        raw = metadata_dict()
        raw["applicability"].update(legal_status="pending_legal_review", review=review("pending"))
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_repealed_document_cannot_be_rag_eligible(self):
        raw = metadata_dict()
        raw["applicability"].update(legal_status="repealed", repeal_date=date(2026, 11, 1))
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_superseded_document_cannot_be_rag_eligible(self):
        raw = metadata_dict()
        raw["applicability"].update(legal_status="superseded")
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_pending_ocr_cannot_be_rag_eligible(self):
        raw = metadata_dict()
        raw["extraction"].update(ocr_status="pending", ocr_review=review("pending"))
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_completed_ocr_and_relationship_reviews_must_bind_to_source_hash(self):
        raw = metadata_dict()
        raw["extraction"].update(ocr_status="completed", ocr_review=review())
        raw["extraction"]["ocr_review"]["evidence"] = [evidence("f" * 64)]
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

        raw = metadata_dict()
        relationship_review = review()
        relationship_review["evidence"] = [evidence("f" * 64)]
        raw["applicability"]["amendment_relationships"] = [{
            "relationship": "amends", "related_source_identifier": "synthetic-related-act",
            "legal_effect_review": relationship_review,
        }]
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_pending_chunk_review_cannot_be_rag_eligible(self):
        raw = metadata_dict()
        raw["extraction"].update(chunk_review=review("pending"))
        with self.assertRaises(ValidationError):
            parse_metadata(raw)

    def test_explicit_rag_rejection_is_auditable_and_not_eligible(self):
        raw = metadata_dict()
        raw["eligibility"] = {
            "rag_eligible": False, "decision": "rejected", "reviewer_id": "synthetic-reviewer",
            "decided_at": NOW, "evidence": [evidence()], "rejection_reason": "synthetic test rejection",
        }
        model = parse_metadata(raw)
        self.assertFalse(model.eligibility.rag_eligible)

    def test_complete_approved_document_contract_is_valid(self):
        model = valid_metadata()
        self.assertTrue(model.eligibility.rag_eligible)
        self.assertEqual(model.schema_version, "legal-document-metadata/v1")

    def test_chunk_eligibility_is_inherited_and_hash_bound(self):
        parent = valid_metadata()
        chunk = ChunkProvenanceV1(
            chunk_id=uuid4(), document_id=uuid4(), source_identifier=parent.provenance.source_identifier,
            source_sha256=SOURCE_HASH, document_version="synthetic-v1", article_reference="Article 1",
            page_start=1, page_end=2, language=LegalLanguage.FR, extraction_method=ExtractionMethod.NATIVE_TEXT,
            text_sha256=CHUNK_HASH, chunk_review=review_model(),
        )
        self.assertTrue(chunk_is_eligible(chunk, parent))
        pending_parent = deepcopy(metadata_dict())
        pending_parent["eligibility"] = {
            "rag_eligible": False, "decision": "pending", "reviewer_id": None,
            "decided_at": None, "evidence": [], "rejection_reason": None,
        }
        self.assertFalse(chunk_is_eligible(chunk, parse_metadata(pending_parent)))
        wrong_hash = chunk.model_copy(update={"source_sha256": "c" * 64})
        self.assertFalse(chunk_is_eligible(wrong_hash, parent))

    def test_version_or_file_hash_change_invalidates_embedding(self):
        parent = valid_metadata()
        chunk = ChunkProvenanceV1(
            chunk_id=UUID("90bc0c62-35bb-4d96-b59d-26035b34d458"), document_id=uuid4(),
            source_identifier=parent.provenance.source_identifier, source_sha256=SOURCE_HASH,
            document_version="synthetic-v1", article_reference="Article 1", page_start=1, page_end=1,
            language=LegalLanguage.FR, extraction_method=ExtractionMethod.NATIVE_TEXT, text_sha256=CHUNK_HASH, chunk_review=review_model(),
        )
        embedding = EmbeddingProvenanceV1(
            chunk_id=chunk.chunk_id, source_sha256=SOURCE_HASH, document_version="synthetic-v1",
            chunk_sha256=CHUNK_HASH, embedding_model="intfloat/multilingual-e5-small",
            model_revision="fd1525a9fd15316a2d503bf26ab031a61d056e98",
        )
        self.assertTrue(embedding_is_current(embedding, chunk, parent))
        changed_version = chunk.model_copy(update={"document_version": "synthetic-v2"})
        self.assertFalse(embedding_is_current(embedding, changed_version, parent))
        changed_hash = chunk.model_copy(update={"source_sha256": "c" * 64})
        self.assertFalse(embedding_is_current(embedding, changed_hash, parent))
        changed_text = chunk.model_copy(update={"text_sha256": "d" * 64})
        self.assertFalse(embedding_is_current(embedding, changed_text, parent))

    def test_lifecycle_blocks_skips_and_requires_metadata_at_approval_gates(self):
        state = DocumentLifecycle.DISCOVERED
        state = transition_document(state, DocumentLifecycle.ACQUIRED)
        state = transition_document(state, DocumentLifecycle.PROVENANCE_PENDING)
        with self.assertRaises(ValueError):
            transition_document(state, DocumentLifecycle.PROVENANCE_VERIFIED)
        with self.assertRaises(ValueError):
            transition_document(state, DocumentLifecycle.LEGAL_VERIFIED, metadata=valid_metadata())
        self.assertEqual(
            transition_document(DocumentLifecycle.CHUNK_REVIEW, DocumentLifecycle.RAG_ELIGIBLE, metadata=valid_metadata()),
            DocumentLifecycle.RAG_ELIGIBLE,
        )
        rejected = deepcopy(metadata_dict())
        rejected["eligibility"] = {
            "rag_eligible": False, "decision": "rejected", "reviewer_id": "reviewer",
            "decided_at": NOW, "evidence": [evidence()], "rejection_reason": "not approved",
        }
        with self.assertRaises(ValueError):
            transition_document(DocumentLifecycle.CHUNK_REVIEW, DocumentLifecycle.RAG_ELIGIBLE,
                                metadata=parse_metadata(rejected))


if __name__ == "__main__":
    unittest.main()
