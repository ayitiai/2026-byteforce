import json
from pathlib import Path
import unittest

from app.evaluation.retrieval_metrics import (
    eligible_evaluation_cases,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    reciprocal_rank,
    duplicate_passage_rate,
)


class RetrievalMetricTests(unittest.TestCase):
    def test_metrics_on_algorithm_fixture(self):
        ranked = ["candidate-a", "gold-1", "gold-2"]
        relevant = {"gold-1", "gold-2"}
        self.assertEqual(recall_at_k(ranked, relevant, 3), 1.0)
        self.assertEqual(reciprocal_rank(ranked, relevant), 0.5)
        self.assertEqual(precision_at_k(ranked, relevant, 3), 2 / 3)
        self.assertEqual(duplicate_passage_rate(ranked), 0.0)
        self.assertGreater(ndcg_at_k(ranked, relevant, 3), 0.0)
        self.assertLess(ndcg_at_k(ranked, relevant, 3), 1.0)

    def test_empty_labels_are_never_scored(self):
        with self.assertRaises(ValueError):
            recall_at_k(["candidate"], set(), 5)

    def test_duplicate_rate_counts_repeated_chunk_ids(self):
        self.assertAlmostEqual(duplicate_passage_rate(["a", "a", "b"]), 1 / 3)

    def test_preparation_dataset_remains_pending(self):
        dataset_path = Path(__file__).parents[2] / "JuriPredict_RAG_Preparation_Phases_1_5" / "06_RAG_EVALUATION_DATASET.jsonl"
        dataset = [json.loads(line) for line in dataset_path.read_text(encoding="utf-8").splitlines() if line.strip()]
        eligible, pending = eligible_evaluation_cases(dataset)
        self.assertEqual(len(dataset), 15)
        self.assertEqual(eligible, [])
        self.assertEqual(pending, 15)


if __name__ == "__main__":
    unittest.main()
