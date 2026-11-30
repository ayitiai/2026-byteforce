from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from app.chunking.legal_chunker import ActSegment, chunk_reviewed_act, mark_chunked
from app.document_processing.models import (
    ExtractedPage,
    IngestionRecord,
    IngestionStatus,
    LegalStatus,
    SourceMetadata,
    VerificationStatus,
)
from app.ingestion.pdf_pipeline import PDFValidationError, approve_extraction_for_chunking, ingest_pdf


class FakePage:
    def __init__(self, text):
        self.text = text

    def extract_text(self, extraction_mode="layout"):
        return self.text


class FakeReader:
    is_encrypted = False

    def __init__(self, _path, strict=True):
        self.pages = [FakePage("")]


def metadata(**kwargs):
    legal_status = kwargs.pop("legal_status", LegalStatus.IN_FORCE)
    verification_status = kwargs.pop("verification_status", VerificationStatus.VERIFIED)
    return SourceMetadata(
        source_id="test-source",
        title="Fixture juridique de test",
        jurisdiction="HT",
        version="fixture-v1",
        verification_status=verification_status,
        legal_status=legal_status,
        verified_by="reviewer-test" if verification_status == VerificationStatus.VERIFIED else None,
        verified_at=datetime.now(timezone.utc) if verification_status == VerificationStatus.VERIFIED else None,
        **kwargs,
    )


class IngestionTests(unittest.TestCase):
    def test_rejects_bad_signature_without_parsing(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "bad.pdf"
            path.write_bytes(b"not a pdf file")
            with self.assertRaises(PDFValidationError):
                ingest_pdf(path, metadata(), max_bytes=1024, max_pages=5)

    def test_corrupt_pdf_and_limits_fail_closed(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "corrupt.pdf"
            path.write_bytes(b"%PDF-1.4 not a parseable PDF")
            with self.assertRaises(PDFValidationError):
                ingest_pdf(path, metadata(), max_bytes=1024, max_pages=5)
            with self.assertRaises(PDFValidationError):
                ingest_pdf(path, metadata(), max_bytes=8, max_pages=5)

    def test_scanned_page_stops_at_needs_review_and_never_runs_ocr(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "scan.pdf"
            path.write_bytes(b"%PDF-1.4 fixture")
            with patch("app.ingestion.pdf_pipeline.PdfReader", FakeReader):
                result = ingest_pdf(path, metadata(), max_bytes=1024, max_pages=5)
            self.assertEqual(result.ingestion_status, IngestionStatus.NEEDS_REVIEW)
            self.assertEqual(result.ocr_status.value, "pending_human_review")
            self.assertFalse(result.retrieval_eligible)
            with self.assertRaises(ValueError):
                approve_extraction_for_chunking(result, reviewer="reviewer")

    def test_native_text_requires_named_review_and_hashes_original(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "native.pdf"
            path.write_bytes(b"%PDF-1.4 fixture")

            class NativeReader(FakeReader):
                def __init__(self, path, strict=True):
                    self.pages = [FakePage("Article 1. Texte vérifiable.")]

            with patch("app.ingestion.pdf_pipeline.PdfReader", NativeReader):
                result = ingest_pdf(path, metadata(), max_bytes=1024, max_pages=5)
            self.assertEqual(result.ingestion_status, IngestionStatus.EXTRACTED)
            with self.assertRaises(ValueError):
                approve_extraction_for_chunking(result, reviewer=" ")
            approve_extraction_for_chunking(result, reviewer="reviewer-1")
            self.assertEqual(len(result.source.source_sha256), 64)


class ChunkerTests(unittest.TestCase):
    def ready_record(self, legal_status=LegalStatus.IN_FORCE):
        source = metadata(legal_status=legal_status, source_sha256="a" * 64)
        text = "LIVRE PREMIER\nCHAPITRE I\nArticle 1. Première règle.\nArticle 2. Deuxième règle."
        record = IngestionRecord(
            source=source,
            original_filename="fixture.pdf",
            byte_size=100,
            page_count=1,
            ingestion_status=IngestionStatus.EXTRACTED,
            extraction_method="fixture",
            pages=[ExtractedPage(page_number=1, text=text, text_sha256="b" * 64, text_char_count=len(text), has_native_text=True)],
        )
        approve_extraction_for_chunking(record, reviewer="reviewer-test")
        return record

    def test_splits_article_boundaries_and_retains_context_pages_and_hashes(self):
        record = self.ready_record()
        chunks = chunk_reviewed_act(record, ActSegment("act-1", "Acte de test", 1, 1))
        self.assertEqual([chunk["article_number"] for chunk in chunks], ["1", "2"])
        self.assertEqual(chunks[0]["pdf_page_start"], 1)
        self.assertEqual(chunks[0]["structure_context"], ["LIVRE PREMIER", "CHAPITRE I"])
        self.assertEqual(len(chunks[0]["text_sha256"]), 64)
        self.assertTrue(all(not chunk["retrieval_eligible"] for chunk in chunks))
        mark_chunked(record, chunks)
        self.assertEqual(record.ingestion_status, IngestionStatus.CHUNKED)
        self.assertFalse(record.retrieval_eligible)

    def test_pending_or_historical_source_is_not_publicly_eligible(self):
        record = self.ready_record(LegalStatus.HISTORICAL)
        chunks = chunk_reviewed_act(record, ActSegment("act-old", "Acte historique", 1, 1))
        self.assertTrue(chunks)
        self.assertFalse(any(chunk["retrieval_eligible"] for chunk in chunks))

    def test_rejects_chunking_before_review_and_unknown_article_structure(self):
        record = self.ready_record()
        record.ingestion_status = IngestionStatus.EXTRACTED
        with self.assertRaises(ValueError):
            chunk_reviewed_act(record, ActSegment("act-1", "Acte", 1, 1))
        record.ingestion_status = IngestionStatus.READY_FOR_CHUNKING
        record.pages[0].text = "Texte OCR sans articles fiables"
        with self.assertRaises(ValueError):
            chunk_reviewed_act(record, ActSegment("act-1", "Acte", 1, 1))


if __name__ == "__main__":
    unittest.main()
