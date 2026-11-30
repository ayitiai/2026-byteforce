import hashlib
import math
import unittest
from datetime import datetime, timezone

from app.embedding.batch import IneligibleChunkError, embed_approved_chunks
from app.vector_store.models import EmbeddingRecord


class RecordingProvider:
    model_id = "intfloat/multilingual-e5-small"
    model_revision = "fd1525a9fd15316a2d503bf26ab031a61d056e98"
    dimension = 2
    config_checksum = "a" * 64

    def __init__(self):
        self.calls = []

    def embed_query(self, text):
        raise NotImplementedError

    def embed_documents(self, texts):
        self.calls.append(list(texts))
        vector = 1 / math.sqrt(2)
        return [[vector, vector] for _ in texts]


def approved_chunk(**overrides):
    text = "Synthetic technical fixture, not a legal source."
    return {
        "document_id": "synthetic-doc",
        "passage_id": "synthetic-passage",
        "chunk_id": "synthetic-chunk",
        "chunker_version": "fixture-v1",
        "language": "fr",
        "text_original": text,
        "text_sha256": hashlib.sha256(text.encode()).hexdigest(),
        "source_sha256": "b" * 64,
        "verification_status": "verified",
        "source_verified_by": "fixture-reviewer",
        "source_verified_at": "2026-01-01T00:00:00Z",
        "legal_status": "in_force",
        "legal_reviewed_by": "fixture-legal-reviewer",
        "legal_reviewed_at": "2026-01-01T00:00:00Z",
        "rag_eligible": True,
        "rag_eligible_by": "fixture-approver",
        "rag_eligible_at": "2026-01-01T00:00:00Z",
        "ingestion_status": "chunked",
        "human_reviewed_by": "fixture-extraction-reviewer",
        "human_reviewed_at": "2026-01-01T00:00:00Z",
        **overrides,
    }


class EligibilityTests(unittest.TestCase):
    def test_approved_synthetic_chunk_is_encoded(self):
        provider = RecordingProvider()
        records = list(embed_approved_chunks(provider, [approved_chunk()], batch_size=1))
        self.assertEqual(len(records), 1)
        self.assertEqual(provider.calls[0][0], approved_chunk()["text_original"])
        self.assertTrue(records[0]["rag_eligible"])

    def test_ineligible_source_is_rejected_before_provider_call(self):
        for updates in (
            {"verification_status": "pending"},
            {"legal_status": "pending_legal_review"},
            {"rag_eligible": False},
            {"ingestion_status": "extracted"},
            {"text_sha256": "0" * 64},
        ):
            with self.subTest(updates=updates):
                provider = RecordingProvider()
                with self.assertRaises((IneligibleChunkError, ValueError)):
                    list(embed_approved_chunks(provider, [approved_chunk(**updates)]))
                self.assertEqual(provider.calls, [])

    def test_embedding_record_requires_approval_hash_and_valid_vector(self):
        vector = [1 / math.sqrt(2), 1 / math.sqrt(2)]
        base = dict(
            document_id="synthetic-doc", passage_id="synthetic-passage", chunk_id="synthetic-chunk",
            embedding=vector, model_id=RecordingProvider.model_id, model_revision=RecordingProvider.model_revision,
            model_config_checksum="a" * 64, dimension=2, chunker_version="fixture-v1",
            preprocessing_version="e5-prefix-normalize-v1", language="fr", document_checksum="b" * 64,
            chunk_checksum="c" * 64, source_verification_status="verified", legal_review_status="approved",
            rag_eligible=True, created_at=datetime.now(timezone.utc),
        )
        self.assertEqual(EmbeddingRecord(**base).dimension, 2)
        with self.assertRaises(ValueError):
            EmbeddingRecord(**{**base, "rag_eligible": False})
        with self.assertRaises(ValueError):
            EmbeddingRecord(**{**base, "embedding": [float("nan"), 0.0]})


if __name__ == "__main__":
    unittest.main()
