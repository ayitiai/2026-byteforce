import math
import tempfile
import unittest
from pathlib import Path

from app.embedding.multilingual_e5_small import (
    APPROVED_MODEL_REVISION,
    MODEL_ID,
    EmbeddingProviderNotReady,
    MultilingualE5SmallProvider,
)


class FakeTokenizer:
    def __call__(self, text, **kwargs):
        return {"input_ids": [0, *text.split(), 1]}


class FakeEncoder:
    max_seq_length = 7
    tokenizer = FakeTokenizer()

    def __init__(self, *, dimension=384, malformed=None):
        self.dimension = dimension
        self.malformed = malformed
        self.seen = []

    def get_sentence_embedding_dimension(self):
        return self.dimension

    def encode(self, sentences, **kwargs):
        self.seen.extend(sentences)
        if self.malformed == "dimension":
            return [[1.0, 0.0] for _ in sentences]
        if self.malformed == "nonfinite":
            return [[float("nan")] + [0.0] * 383 for _ in sentences]
        value = 1.0 / math.sqrt(384)
        return [[value] * 384 for _ in sentences]


class EmbeddingProviderTests(unittest.TestCase):
    def provider(self, encoder=None):
        return MultilingualE5SmallProvider(
            encoder or FakeEncoder(),
            model_id=MODEL_ID,
            model_revision=APPROVED_MODEL_REVISION,
            max_sequence_length=7,
        )

    def test_query_and_passage_prefixes_are_distinct_and_normalized(self):
        encoder = FakeEncoder()
        provider = self.provider(encoder)
        query_vector = provider.embed_query("Bonjou kijan ou ye")
        passage_vector = provider.embed_documents(["Bonjour comment allez-vous"])[0]
        self.assertTrue(encoder.seen[0].startswith("query: "))
        self.assertTrue(encoder.seen[1].startswith("passage: "))
        self.assertEqual(len(query_vector), 384)
        self.assertAlmostEqual(math.sqrt(sum(value * value for value in passage_vector)), 1.0, places=5)

    def test_rejects_empty_and_overlong_inputs_before_encode(self):
        encoder = FakeEncoder()
        provider = self.provider(encoder)
        with self.assertRaises(ValueError):
            provider.embed_query("  ")
        with self.assertRaises(ValueError):
            provider.embed_documents([])
        with self.assertRaises(ValueError):
            provider.embed_query("one two three four five")
        self.assertEqual(encoder.seen, [])

    def test_rejects_wrong_dimension_and_nonfinite_outputs(self):
        with self.assertRaises(EmbeddingProviderNotReady):
            self.provider(FakeEncoder(malformed="dimension")).embed_query("hello")
        with self.assertRaises(EmbeddingProviderNotReady):
            self.provider(FakeEncoder(malformed="nonfinite")).embed_query("hello")

    def test_requires_supported_model_and_immutable_revision(self):
        with self.assertRaises(ValueError):
            MultilingualE5SmallProvider(FakeEncoder(), model_id="other/model", model_revision="a" * 40)
        with self.assertRaises(ValueError):
            MultilingualE5SmallProvider(FakeEncoder(), model_id=MODEL_ID, model_revision="a" * 40)

    def test_missing_local_snapshot_fails_without_network_or_download(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaises(EmbeddingProviderNotReady):
                MultilingualE5SmallProvider.from_local_cache(
                    model_id=MODEL_ID,
                    model_revision=APPROVED_MODEL_REVISION,
                    cache_dir=Path(temporary),
                )


if __name__ == "__main__":
    unittest.main()
