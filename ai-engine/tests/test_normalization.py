import unittest

from app.document_processing.normalization import (
    NORMALIZER_VERSION,
    normalize_legal_text,
    normalize_line,
    normalize_lines,
)


class NormalizationTests(unittest.TestCase):
    def test_collapses_layout_space_runs_and_trims_lines(self):
        self.assertEqual(normalize_line("   Article       premier:     Texte   "), "Article premier: Texte")

    def test_space_like_and_invisible_characters(self):
        self.assertEqual(normalize_line("Port au Prince\tHaïti"), "Port au Prince Haïti")
        self.assertEqual(normalize_line("consti­tution​﻿"), "constitution")

    def test_unicode_nfc(self):
        decomposed = "République"
        self.assertEqual(normalize_line(decomposed), "République")

    def test_never_changes_letters_or_digits(self):
        # OCR errors are preserved: correcting them is a human review task.
        degraded = "Baiti e s t une Republique ind,pendante Article ] 26 J3l"
        self.assertEqual(normalize_line(degraded), degraded)

    def test_line_count_is_preserved(self):
        text = "a\r\n\r\n\r\n  b  \rc\n"
        self.assertEqual(len(normalize_lines(text)), len(text.replace("\r\n", "\n").replace("\r", "\n").split("\n")))

    def test_block_normalization_collapses_blank_runs_and_is_idempotent(self):
        text = "Article 1:   Texte\n\n\n\n  suite  \n"
        once = normalize_legal_text(text)
        self.assertEqual(once, "Article 1: Texte\n\nsuite")
        self.assertEqual(normalize_legal_text(once), once)

    def test_version_identifier(self):
        self.assertEqual(NORMALIZER_VERSION, "legal-text-normalize-v1")


if __name__ == "__main__":
    unittest.main()
