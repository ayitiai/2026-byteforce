import unittest

from app.chunking.legal_chunker import (
    CHUNKER_VERSION,
    ActSegment,
    analyze_article_markers,
    chunk_reviewed_act,
    find_article_markers,
)
from app.document_processing.models import ExtractedPage, IngestionRecord, IngestionStatus
from app.document_processing.normalization import normalize_lines
from app.ingestion.pdf_pipeline import approve_extraction_for_chunking
from tests.test_pipeline import metadata


def numbers(text: str) -> list[str]:
    return [marker.article_number for marker in find_article_markers(normalize_lines(text))]


def ready_record(*page_texts: str) -> IngestionRecord:
    pages = [
        ExtractedPage(page_number=i, text=t, text_sha256="b" * 64, text_char_count=len(t), has_native_text=True)
        for i, t in enumerate(page_texts, start=1)
    ]
    record = IngestionRecord(
        source=metadata(source_sha256="a" * 64),
        original_filename="fixture.pdf",
        byte_size=100,
        page_count=len(pages),
        ingestion_status=IngestionStatus.EXTRACTED,
        extraction_method="fixture",
        pages=pages,
    )
    return approve_extraction_for_chunking(record, reviewer="reviewer-test")


class ArticleGrammarTests(unittest.TestCase):
    def test_article_premier_and_1er_are_article_1(self):
        self.assertEqual(numbers("Article premier: A\nArticle 2: B"), ["1", "2"])
        self.assertEqual(numbers("Article 1er. A"), ["1"])

    def test_sub_articles_are_distinct_from_their_parent(self):
        self.assertEqual(numbers("Article 12: A\nArticle 12-1: B\nArticle 12-2: C"), ["12", "12-1", "12-2"])

    def test_premier_with_sub_number(self):
        self.assertEqual(numbers("Article premier-1: B"), ["1-1"])

    def test_spaced_and_dotted_sub_article_separators(self):
        self.assertEqual(numbers("Article 12- 2: A\nArticle 60.-2: B\nArticle 5 - 1 : C"), ["12-2", "60-2", "5-1"])

    def test_header_separators(self):
        self.assertEqual(numbers("Article 7.- A\nArticle 8 : B\nArticle 9; C\nArt. 10. D"), ["7", "8", "9", "10"])

    def test_bis_ter_suffixes(self):
        self.assertEqual(numbers("Article 5 bis: A\nArticle 5ter. B"), ["5bis", "5ter"])

    def test_cross_references_at_line_start_are_not_headers(self):
        self.assertEqual(numbers("Article 5 de la présente loi s'applique.\nArticle 6: B"), ["6"])

    def test_degraded_one_like_characters_are_repaired_and_flagged(self):
        markers = find_article_markers(normalize_lines(
            "Article ] 26: A\nArticle J3l: B\nArticle l 30.- C\nArticle 42-l: D\nArt:! cle 111-3: E\nArticle 7 4.- F"
        ))
        self.assertEqual([m.article_number for m in markers], ["126", "131", "130", "42-1", "111-3", "74"])
        self.assertTrue(all(m.repaired for m in markers))

    def test_clean_headers_are_not_flagged_as_repaired(self):
        markers = find_article_markers(normalize_lines("Article 12: A\nArticle 12-1: B\nArticle premier: C"))
        self.assertFalse(any(m.repaired for m in markers))

    def test_lowercase_letters_are_not_treated_as_digits(self):
        report = analyze_article_markers("Article 2jS: Les Fonctionnaires")
        self.assertEqual(report["marker_count"], 0)
        self.assertEqual(len(report["unrecognized_header_lines"]), 1)

    def test_unparseable_sub_numbers_are_not_truncated_to_the_parent(self):
        # "35-3"" must not become a second "35"; it is left for human review.
        report = analyze_article_markers('Article 35: A\nArticle 35-3": B\nArticle 264-?: C\nArticle 289-b Dans D')
        self.assertEqual(report["duplicate_article_numbers"], {})
        self.assertEqual([n for _, n in report["repaired_headers"]], [])
        self.assertEqual(len(report["unrecognized_header_lines"]), 3)

    def test_analysis_reports_duplicates_and_missing_numbers(self):
        report = analyze_article_markers("Article 1: A\nArticle 3: B\nArticle 3: C", expected_main_range=(1, 4))
        self.assertEqual(report["duplicate_article_numbers"], {"3": 2})
        self.assertEqual(report["missing_main_numbers"], [2, 4])
        self.assertEqual(report["chunker_version"], CHUNKER_VERSION)


class ChunkerV2Tests(unittest.TestCase):
    def test_chunks_keep_raw_header_and_add_normalized_text(self):
        record = ready_record("TITRE I\nArticle   premier:   La   règle.\n  suite   du texte\nArticle 1-1: Autre règle.")
        chunks = chunk_reviewed_act(record, ActSegment("act-1", "Acte", 1, 1))
        self.assertEqual([c["article_number"] for c in chunks], ["1", "1-1"])
        first = chunks[0]
        self.assertEqual(first["text_original"], "Article   premier:   La   règle.\n  suite   du texte")
        self.assertEqual(first["text_normalized"], "Article premier: La règle.\nsuite du texte")
        self.assertEqual(first["article_header_raw"], "Article premier")
        self.assertEqual(first["structure_context"], ["TITRE I"])
        self.assertEqual(len({c["chunk_id"] for c in chunks}), 2)
        self.assertEqual(first["chunker_version"], "legal-article-regex-v2")
        self.assertEqual(first["normalizer_version"], "legal-text-normalize-v1")
        self.assertEqual(len(first["text_normalized_sha256"]), 64)

    def test_page_bounds_follow_the_lines_of_each_article(self):
        record = ready_record("Article 1: Début\nsuite", "fin de l'article 1\nArticle 2: Autre")
        chunks = chunk_reviewed_act(record, ActSegment("act-1", "Acte", 1, 2))
        self.assertEqual((chunks[0]["pdf_page_start"], chunks[0]["pdf_page_end"]), (1, 2))
        self.assertEqual((chunks[1]["pdf_page_start"], chunks[1]["pdf_page_end"]), (2, 2))

    def test_duplicate_article_numbers_fail_closed(self):
        record = ready_record("Article 3: A\nArticle 3: B")
        with self.assertRaisesRegex(ValueError, "Duplicate article numbers"):
            chunk_reviewed_act(record, ActSegment("act-1", "Acte", 1, 1))

    def test_unparseable_header_lines_fail_closed(self):
        record = ready_record("Article 3: A\nArticle 2Y2: B")
        with self.assertRaisesRegex(ValueError, "could not be parsed"):
            chunk_reviewed_act(record, ActSegment("act-1", "Acte", 1, 1))


if __name__ == "__main__":
    unittest.main()
