"""Before/after segmentation measurements on the real 1987 Constitution extraction.

Reads the committed, read-only artifact
data/document-artifacts/constitution-haiti-1987/run-20261125/extracted-pages.jsonl.
The expected values are the measured results of this chunker version on that
artifact; they document quality, they are not a legal validation.
"""

from collections import Counter
import json
from pathlib import Path
import re
import unittest

from app.chunking.legal_chunker import analyze_article_markers

ARTIFACT = (
    Path(__file__).resolve().parents[1]
    / "data/document-artifacts/constitution-haiti-1987/run-20261125/extracted-pages.jsonl"
)
# The v1 grammar, kept verbatim for the before/after comparison.
V1_ARTICLE = re.compile(r"(?im)^\s*(?:Article|Art\.)\s*([0-9]+(?:\s*(?:bis|ter|quater))?)\b\s*[.:—–-]?\s*")


@unittest.skipUnless(ARTIFACT.is_file(), "constitution extraction artifact not available")
class ConstitutionSegmentationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pages = [json.loads(line) for line in ARTIFACT.read_text(encoding="utf-8").splitlines() if line.strip()]
        cls.text = "\n".join(page["text_original"] for page in pages)
        cls.report = analyze_article_markers(cls.text, expected_main_range=(1, 298))

    def test_v1_baseline_had_colliding_article_ids(self):
        ids = [m.group(1).replace(" ", "") for m in V1_ARTICLE.finditer(self.text)]
        duplicated = [number for number, count in Counter(ids).items() if count > 1]
        self.assertEqual((len(ids), len(set(ids)), len(duplicated)), (428, 262, 80))

    def test_v2_nearly_eliminates_collisions(self):
        self.assertEqual(self.report["marker_count"], 439)
        self.assertEqual(self.report["unique_article_count"], 438)
        # Remaining collision: "Article 1:5" (article 15 with a misread colon)
        # parses as a second article 1. It is reported, and chunking fails closed.
        self.assertEqual(self.report["duplicate_article_numbers"], {"1": 2})

    def test_sub_articles_and_premier_are_recognised(self):
        repaired = dict(self.report["repaired_headers"])
        self.assertEqual(repaired["Article p mier-1"], "1-1")
        self.assertEqual(repaired["Article ] 26"], "126")
        self.assertEqual(repaired["Article J3l"], "131")
        # 26 repaired numbers plus 7 degraded keywords ("Art:lcle", "Art-icle", ...).
        self.assertEqual(len(self.report["repaired_headers"]), 33)

    def test_unresolvable_headers_and_gaps_are_reported_not_guessed(self):
        self.assertEqual(len(self.report["unrecognized_header_lines"]), 17)
        self.assertEqual(len(self.report["missing_main_numbers"]), 29)
        self.assertIn("Article 2Y2: Le Conseil Electoral Provisoire", self.report["unrecognized_header_lines"][-1])


if __name__ == "__main__":
    unittest.main()
