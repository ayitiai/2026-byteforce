import math
import os
import unittest
from pathlib import Path

from app.embedding.multilingual_e5_small import MODEL_ID, MultilingualE5SmallProvider


REVISION = os.getenv("AI_ENGINE_EMBEDDING_MODEL_REVISION", "")
CACHE_DIR = os.getenv("AI_ENGINE_EMBEDDING_CACHE_DIR", "")
RUN_REAL_MODEL = os.getenv("AI_ENGINE_RUN_REAL_MODEL_TESTS", "false").lower() == "true"
REAL_MODEL_AVAILABLE = bool(RUN_REAL_MODEL and REVISION and CACHE_DIR)


@unittest.skipUnless(
    REAL_MODEL_AVAILABLE,
    "Real E5 integration is opt-in and requires an approved pinned model already present in the local cache",
)
class RealE5IntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.provider = MultilingualE5SmallProvider.from_local_cache(
            model_id=MODEL_ID,
            model_revision=REVISION,
            cache_dir=Path(CACHE_DIR),
        )

    def test_real_model_multilingual_query_and_passage_embeddings(self):
        examples = [
            "Bonjou, kijan ou ye jodi a?",
            "Bonjour, comment allez-vous aujourd'hui ?",
            "Hello, how are you today?",
        ]
        vectors = self.provider.embed_documents(examples)
        self.assertEqual(len(vectors), len(examples))
        self.assertTrue(all(len(vector) == 384 for vector in vectors))
        self.assertTrue(all(math.isfinite(value) for vector in vectors for value in vector))
        self.assertTrue(all(abs(math.sqrt(sum(value * value for value in vector)) - 1) < 1e-3 for vector in vectors))
        query = self.provider.embed_query("Poukisa tribinal la deside konsa?")
        self.assertEqual(len(query), 384)
        self.assertAlmostEqual(math.sqrt(sum(value * value for value in query)), 1.0, places=3)
        self.assertEqual(self.provider.model_revision, REVISION)
        self.assertEqual(self.provider.max_sequence_length, 512)
        self.assertEqual(str(self.provider._encoder.device), "cpu")
        with self.assertRaises(ValueError):
            self.provider.embed_query("word " * 700)


if __name__ == "__main__":
    unittest.main()
