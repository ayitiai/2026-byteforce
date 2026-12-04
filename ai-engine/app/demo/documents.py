"""Text extraction from a document supplied by the user (PDF, Word .docx, TXT, MD).

Processed in memory only: nothing is written to disk, stored or logged.
Scanned PDFs (no text layer) are OCR'd on their first pages only, because
Tesseract takes tens of seconds per page on the demo CPU.
"""

from __future__ import annotations

import io
import re
import zipfile
from dataclasses import dataclass
from xml.etree import ElementTree

MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
MAX_PDF_PAGES = 50
OCR_MAX_PAGES = 3
MIN_TEXT_LAYER_CHARS = 100
MAX_DOCX_XML_BYTES = 20 * 1024 * 1024  # zip-bomb guard for word/document.xml
SUPPORTED = {"pdf", "docx", "txt", "md"}
_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class DocumentError(ValueError):
    """The document cannot be analysed; `code` is safe to return to the client."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class ExtractedDocument:
    text: str
    kind: str
    pages: int | None
    method: str  # text_layer | ocr_first_pages | docx_xml | plain_text
    ocr_pages: int = 0


def _kind(filename: str) -> str:
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in SUPPORTED:
        raise DocumentError("unsupported_document_type")
    return extension


def _clean(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\xad", "")
    text = re.sub(r"[ \t]+", " ", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _pdf(data: bytes) -> ExtractedDocument:
    import pypdfium2 as pdfium

    try:
        pdf = pdfium.PdfDocument(data)
    except Exception as exc:
        raise DocumentError("unreadable_document") from exc
    try:
        pages = len(pdf)
        if pages > MAX_PDF_PAGES:
            raise DocumentError("too_many_pages")
        text = "\n\n".join(pdf[i].get_textpage().get_text_bounded() for i in range(pages))
        if len(text.strip()) >= MIN_TEXT_LAYER_CHARS:
            return ExtractedDocument(_clean(text), "pdf", pages, "text_layer")
        # Scanned PDF: OCR the first pages only.
        try:
            import pytesseract
        except ImportError as exc:
            raise DocumentError("scanned_document_not_supported") from exc
        ocr_pages = min(pages, OCR_MAX_PAGES)
        parts = []
        for i in range(ocr_pages):
            image = pdf[i].render(scale=2.0).to_pil()
            parts.append(pytesseract.image_to_string(image, lang="fra"))
        text = _clean("\n\n".join(parts))
        if not text:
            raise DocumentError("no_text_found")
        return ExtractedDocument(text, "pdf", pages, "ocr_first_pages", ocr_pages)
    finally:
        pdf.close()


def _docx(data: bytes) -> ExtractedDocument:
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
        info = archive.getinfo("word/document.xml")
    except (zipfile.BadZipFile, KeyError) as exc:
        raise DocumentError("unreadable_document") from exc
    if info.file_size > MAX_DOCX_XML_BYTES:
        raise DocumentError("document_too_large")
    try:
        root = ElementTree.fromstring(archive.read(info))
    except ElementTree.ParseError as exc:
        raise DocumentError("unreadable_document") from exc
    paragraphs = []
    for paragraph in root.iter(f"{_W}p"):
        runs = []
        for node in paragraph.iter():
            if node.tag == f"{_W}t" and node.text:
                runs.append(node.text)
            elif node.tag == f"{_W}tab":
                runs.append("\t")
            elif node.tag in (f"{_W}br", f"{_W}cr"):
                runs.append("\n")
        paragraphs.append("".join(runs))
    return ExtractedDocument(_clean("\n".join(paragraphs)), "docx", None, "docx_xml")


def _plain(data: bytes, kind: str) -> ExtractedDocument:
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="replace")
    return ExtractedDocument(_clean(text), kind, None, "plain_text")


def extract_document(data: bytes, filename: str) -> ExtractedDocument:
    if not data:
        raise DocumentError("empty_document")
    if len(data) > MAX_DOCUMENT_BYTES:
        raise DocumentError("document_too_large")
    kind = _kind(filename)
    if kind == "pdf":
        document = _pdf(data)
    elif kind == "docx":
        document = _docx(data)
    else:
        document = _plain(data, kind)
    if not document.text:
        raise DocumentError("no_text_found")
    return document
