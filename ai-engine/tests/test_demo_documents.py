import asyncio
import base64
import io
import sys
import types
import unittest
import zipfile

import httpx

from app.contracts.internal import AnswerRequest
from app.core.config import Settings
from app.demo.answer import DOCUMENT_RULES, DemoAnswerService
from app.demo.documents import DocumentError, ExtractedDocument, extract_document
from app.main import create_app
from tests.test_demo_answer import FakeEmbedding, FakeRepository, passage

TOKEN = {"Authorization": "Bearer test-only-secret"}
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def docx(paragraphs: list[str]) -> bytes:
    body = "".join(f'<w:p><w:r><w:t xml:space="preserve">{p}</w:t></w:r></w:p>' for p in paragraphs)
    xml = f'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="{W}"><w:body>{body}</w:body></w:document>'
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("word/document.xml", xml)
    return buffer.getvalue()


def pdf(text: str | None) -> bytes:
    """A minimal one-page PDF, with a text layer or blank (like a scan)."""
    content = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode("latin-1") if text else b""
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(content) + content + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = io.BytesIO()
    out.write(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(out.tell())
        out.write(b"%d 0 obj\n" % number + body + b"\nendobj\n")
    xref = out.tell()
    out.write(b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1))
    for offset in offsets:
        out.write(b"%010d 00000 n \n" % offset)
    out.write(b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF" % (len(objects) + 1, xref))
    return out.getvalue()


LONG_TEXT = "Contrat de bail entre les parties. " * 10


class ExtractionTests(unittest.TestCase):
    def test_word_documents_keep_their_paragraphs_and_accents(self):
        doc = extract_document(docx(["Contrat de bail à Port-au-Prince", "Article 3 : le loyer est payé d’avance."]), "bail.docx")
        self.assertEqual((doc.kind, doc.method), ("docx", "docx_xml"))
        self.assertEqual(doc.text, "Contrat de bail à Port-au-Prince\nArticle 3 : le loyer est payé d’avance.")

    def test_plain_text_in_utf8_or_windows_encoding(self):
        self.assertEqual(extract_document("Kreyòl : lwa a".encode("utf-8"), "note.txt").text, "Kreyòl : lwa a")
        self.assertEqual(extract_document("Décret pénal".encode("cp1252"), "note.md").text, "Décret pénal")

    def test_pdf_text_layer(self):
        doc = extract_document(pdf(LONG_TEXT), "contrat.pdf")
        self.assertEqual((doc.kind, doc.method, doc.pages), ("pdf", "text_layer", 1))
        self.assertIn("Contrat de bail entre les parties.", doc.text)

    def test_scanned_pdf_is_ocrd_on_its_first_pages_only(self):
        calls = []
        fake = types.ModuleType("pytesseract")
        fake.image_to_string = lambda image, lang: calls.append(lang) or "Texte reconnu par OCR."
        sys.modules["pytesseract"] = fake
        try:
            doc = extract_document(pdf(None), "scan.pdf")
        finally:
            del sys.modules["pytesseract"]
        self.assertEqual((doc.method, doc.ocr_pages, doc.text), ("ocr_first_pages", 1, "Texte reconnu par OCR."))
        self.assertEqual(calls, ["fra"])

    def test_rejections_have_safe_codes(self):
        cases = {
            "unsupported_document_type": (b"\x89PNG", "photo.png"),
            "empty_document": (b"", "vide.pdf"),
            "unreadable_document": (b"not a zip", "faux.docx"),
            "document_too_large": (b"x" * (10 * 1024 * 1024 + 1), "gros.txt"),
            "no_text_found": (b"   \n  ", "blanc.txt"),
        }
        for code, (data, name) in cases.items():
            with self.assertRaises(DocumentError, msg=code) as raised:
                extract_document(data, name)
            self.assertEqual(raised.exception.code, code)


class RecordingLLM:
    model = "fake"
    temperature = 0.1

    def __init__(self, output):
        self.output = output
        self.system = self.user = None

    async def generate_json(self, *, system, user, schema, max_tokens=1000):
        self.system, self.user = system, user
        return self.output


class AnalysisTests(unittest.TestCase):
    def analyze(self, document, output, question="Ce contrat est-il conforme ?"):
        llm = RecordingLLM(output)
        service = DemoAnswerService(FakeEmbedding(), FakeRepository([passage("a", "4", corpus="PENAL_RAG")]), llm, candidates=20, top_k=4)
        result = asyncio.run(service.analyze_document(AnswerRequest(question=question, jurisdictions=["HT"], language="fr"), document))
        return result, llm

    def test_document_is_context_never_a_source(self):
        document = ExtractedDocument("Clause pénale du contrat de bail. " * 200, "docx", None, "docx_xml")
        result, llm = self.analyze(document, {"answer": "Le décret de 2020 prévoyait une interprétation stricte [S1].",
                                              "used_sources": ["S1"], "insufficient_evidence": False})
        self.assertIn("DOCUMENT fourni par l'utilisateur", llm.user)
        self.assertIn(DOCUMENT_RULES.strip()[:40], llm.system)
        self.assertLessEqual(llm.user.count("Clause pénale"), 3500 // len("Clause pénale du contrat de bail. ") + 1)
        self.assertEqual([c["source_id"] for c in result["citations"]], ["a"])
        self.assertTrue(any("n'est pas une source juridique" in note for note in result["limitations"]))
        self.assertTrue(any("premiers caractères" in note for note in result["limitations"]))
        self.assertIn("not_in_force", {w["type"] for w in result["warnings"]})

    def test_ocr_documents_are_flagged_and_unsupported_answers_still_abstain(self):
        document = ExtractedDocument("Texte court scanné.", "pdf", 12, "ocr_first_pages", 3)
        result, _ = self.analyze(document, {"answer": "Pas de source.", "used_sources": [], "insufficient_evidence": True})
        self.assertEqual(result["code"], "insufficient_evidence")
        document_result, _ = self.analyze(document, {"answer": "Interprétation stricte [S1].", "used_sources": ["S1"], "insufficient_evidence": False})
        self.assertTrue(any("OCR automatique sur les 3 premières pages (sur 12)" in note for note in document_result["limitations"]))


class DocumentRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = create_app(Settings(service_token="test-only-secret"))
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()

    def body(self, data: bytes, name: str):
        return {"filename": name, "content_base64": base64.b64encode(data).decode(), "language": "fr"}

    async def test_requires_the_service_token_and_reports_safe_errors(self):
        self.app.state.demo_answer_service = object()
        denied = await self.client.post("/internal/v1/documents/analyze", json=self.body(b"abc", "a.txt"))
        self.assertEqual(denied.status_code, 401)
        bad_type = await self.client.post("/internal/v1/documents/analyze", headers=TOKEN, json=self.body(b"abc", "a.exe"))
        self.assertEqual((bad_type.status_code, bad_type.json()["detail"]["code"]), (422, "unsupported_document_type"))
        bad_b64 = await self.client.post("/internal/v1/documents/analyze", headers=TOKEN,
                                         json={"filename": "a.txt", "content_base64": "@@@@"})
        self.assertEqual(bad_b64.json()["detail"]["code"], "invalid_document_encoding")

    async def test_analyses_a_document_with_a_default_question(self):
        seen = {}

        class Service:
            async def analyze_document(self, request, document):
                seen["question"], seen["text"] = request.question, document.text
                return {"status": "partial", "code": "insufficient_evidence", "answer": "Aucune source.", "citations": [],
                        "jurisdictions": ["HT"], "limitations": [], "warnings": []}

        self.app.state.demo_answer_service = Service()
        response = await self.client.post("/internal/v1/documents/analyze", headers=TOKEN,
                                          json=self.body(docx(["Contrat de bail"]), "bail.docx"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(seen["text"], "Contrat de bail")
        self.assertIn("se rapportent à ce document", seen["question"])


if __name__ == "__main__":
    unittest.main()
