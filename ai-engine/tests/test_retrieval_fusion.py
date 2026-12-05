import unittest

from pydantic import ValidationError

from app.retrieval.fusion import reciprocal_rank_fusion, reciprocal_rank_fusion_many
from app.retrieval.models import RetrievalRequest


def row(chunk_id: str, content: str = "fixture") -> dict:
    return {"chunk_id": chunk_id, "document_id": "doc-" + chunk_id, "document_title": "synthetic fixture", "content": content}


class RetrievalFusionTests(unittest.TestCase):
    def test_rrf_merges_by_chunk_id_and_orders_ties_stably(self):
        result = reciprocal_rank_fusion(
            [row("b"), row("a")], [row("a"), row("c")], constant=60, limit=3
        )
        self.assertEqual([item["chunk_id"] for item in result], ["a", "b", "c"])
        self.assertEqual(len({item["chunk_id"] for item in result}), 3)
        self.assertEqual(result[0]["vector_rank"], 2)
        self.assertEqual(result[0]["lexical_rank"], 1)
        self.assertEqual(result[0]["final_rank"], 1)
        self.assertAlmostEqual(result[0]["rrf_score"], 1 / 62 + 1 / 61)

    def test_many_query_rankings_fuse_without_flattening_rank_positions(self):
        first = [row("a"), row("b")]
        second = [row("b"), row("c")]
        result = reciprocal_rank_fusion_many([first, second], constant=1, limit=3)
        self.assertEqual([item["chunk_id"] for item in result], ["b", "a", "c"])
        self.assertAlmostEqual(result[0]["rrf_score"], 1.0 / 3 + 1.0 / 2)

    def test_many_query_rankings_can_weight_the_primary_translation(self):
        original = [row("aux"), row("target")]
        translated = [row("target"), row("primary")]
        result = reciprocal_rank_fusion_many([original, translated], weights=[0.25, 1.0], constant=1, limit=3)
        self.assertEqual([item["chunk_id"] for item in result], ["target", "primary", "aux"])

    def test_request_rejects_empty_and_overlong_queries(self):
        with self.assertRaises(ValidationError):
            RetrievalRequest(contract_version="legal-retrieval/v1", query="   ", language="ht")
        with self.assertRaises(ValidationError):
            RetrievalRequest(contract_version="legal-retrieval/v1", query="!!!", language="ht")
        with self.assertRaises(ValidationError):
            RetrievalRequest(contract_version="legal-retrieval/v1", query="x" * 501, language="fr")

    def test_request_rejects_unknown_fields_and_unbounded_top_k(self):
        with self.assertRaises(ValidationError):
            RetrievalRequest(contract_version="legal-retrieval/v1", query="article 12", language="fr", top_k=51)
        with self.assertRaises(ValidationError):
            RetrievalRequest(contract_version="legal-retrieval/v1", query="article 12", language="fr", answer="invent")

    def test_request_rejects_unknown_contract_version(self):
        with self.assertRaises(ValidationError):
            RetrievalRequest(contract_version="legal-retrieval/v2", query="article 12", language="fr")


if __name__ == "__main__":
    unittest.main()
