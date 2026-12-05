"""1987 Constitution re-segmentation: OCR header noise and image-checked corrections."""

import json
import unittest
from pathlib import Path

from app.demo.segmentation import apply_header_corrections, segment_pages, strip_header_noise

RUN = Path(__file__).parents[1] / "data/document-artifacts/constitution-haiti-1987/run-20261205-ocr"


class HeaderNoiseTests(unittest.TestCase):
    def test_stray_punctuation_before_article_is_removed_only_at_line_start(self):
        text = ", Article 45: Nulle peine…\n“- Article 96: Pour être élu…\n» Article 44: Les détenus…\nvoir l'Article 3, alinéa 2"
        cleaned = strip_header_noise(text).split("\n")
        self.assertEqual(cleaned[0], "Article 45: Nulle peine…")
        self.assertEqual(cleaned[1], "Article 96: Pour être élu…")
        self.assertEqual(cleaned[2], "Article 44: Les détenus…")
        self.assertEqual(cleaned[3], "voir l'Article 3, alinéa 2")  # text unchanged elsewhere

    def test_noisy_header_becomes_its_own_article(self):
        pages = [(10, "Article 44: Les détenus provisoires.\n, Article 45: Nulle peine ne peut être établie que par la Loi.")]
        merged = [p.article_number for p in segment_pages(pages)]
        separated = [p.article_number for p in segment_pages(pages, strip_noise=True)]
        self.assertEqual(merged, ["44"])
        self.assertEqual(separated, ["44", "45"])


class HeaderCorrectionTests(unittest.TestCase):
    PAGES = [(14, "Article 67: Le Conseil Municipal.\nArticle 68 Le Mandat du Conseil Municipal est de quatre (4) ans.")]

    def test_unresolved_header_gets_the_number_read_on_the_image(self):
        passages = segment_pages(self.PAGES)
        self.assertEqual([p.article_number for p in passages], ["67", None])
        corrected = apply_header_corrections(passages, [
            {"page": 14, "header_raw": "Article 68 Le Mandat", "article_number": "68", "evidence": "image p. 14"},
        ])
        last = corrected[-1]
        self.assertEqual((last.article_number, last.article_number_status, last.article_label), ("68", "repaired", "Article 68"))
        self.assertIn("article_number_from_image_checked_correction", last.notes)
        self.assertIn("Le Mandat du Conseil Municipal", last.text_normalized)  # text kept as extracted

    def test_a_correction_that_matches_nothing_or_duplicates_a_number_is_refused(self):
        with self.assertRaises(ValueError):
            apply_header_corrections(segment_pages(self.PAGES), [
                {"page": 15, "header_raw": "Article 68 Le Mandat", "article_number": "68", "evidence": "wrong page"},
            ])
        with self.assertRaises(ValueError):
            apply_header_corrections(segment_pages(self.PAGES), [
                {"page": 14, "header_raw": "Article 68 Le Mandat", "article_number": "67", "evidence": "duplicate"},
            ])


class Constitution1987RunTests(unittest.TestCase):
    """The committed OCR run and correction table, segmented as the index builds them."""

    @classmethod
    def setUpClass(cls):
        rows = [json.loads(l) for l in (RUN / "extracted-pages.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
        corrections = json.loads((RUN / "header-corrections.json").read_text(encoding="utf-8"))["corrections"]
        cls.passages = apply_header_corrections(
            segment_pages([(r["pdf_page"], r["text_original"]) for r in rows], strip_noise=True), corrections)
        cls.numbers = [p.article_number for p in cls.passages if p.article_number]

    def test_every_article_from_1_to_298_is_found_once(self):
        mains = {int(n.split("-")[0]) for n in self.numbers if n.split("-")[0].isdigit()}
        self.assertEqual([n for n in range(1, 299) if n not in mains], [])
        self.assertEqual(len(self.numbers), len(set(self.numbers)))

    def test_articles_lost_by_the_first_index_are_separate(self):
        for article in ("12-1", "15", "45", "68", "111-6", "127", "129-6", "147", "148", "149", "149-1", "227", "264-2", "267-2", "292"):
            self.assertIn(article, self.numbers, article)
        texts = {p.article_number: p.text_normalized for p in self.passages if p.article_number}
        self.assertIn("vacance de la Présidence", texts["149"])
        self.assertNotIn("vacance de la Présidence", texts["147"])

    def test_article_premier_sub_articles_are_numbered(self):
        # "Article premier-l" (OCR "l" for "1") is article 1-1, the capital.
        self.assertIn("1-1", self.numbers)
        self.assertNotIn("1-l", self.numbers)

    def test_only_the_preamble_is_unresolved(self):
        unresolved = [p for p in self.passages if p.article_number_status == "unresolved"]
        self.assertEqual(len(unresolved), 1)
        self.assertIsNone(unresolved[0].header_raw)


if __name__ == "__main__":
    unittest.main()
