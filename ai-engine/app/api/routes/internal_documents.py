"""Private document analysis: a user-supplied PDF/DOCX/TXT/MD read in the light
of the corpus. Service token only (NestJS checks the user). The document is
processed in memory and never stored or logged.
"""

from __future__ import annotations

import base64
import binascii
import logging
from typing import Literal

import anyio
from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from app.api.routes.internal import authenticate, unavailable
from app.contracts.internal import AnswerRequest, AnswerResponse
from app.demo.answer import DEFAULT_DOCUMENT_QUESTION
from app.demo.documents import MAX_DOCUMENT_BYTES, DocumentError, extract_document
from app.demo.llm import LLMUnavailable
from app.demo.retrieval import DemoRetrievalUnavailable
from app.embedding.runtime import EmbeddingRuntimeNotReady

router = APIRouter(prefix="/internal/v1", tags=["internal"])
logger = logging.getLogger(__name__)


class DocumentAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str = Field(default="", max_length=2000)
    language: Literal["fr", "ht"] = "fr"
    corpora: list[Literal["GLOBAL_MULTI_CORPUS_RAG", "CONSTITUTIONAL_RAG", "PENAL_RAG"]] | None = None
    filename: str = Field(min_length=1, max_length=255)
    # base64 of at most MAX_DOCUMENT_BYTES (4/3 overhead).
    content_base64: str = Field(min_length=4, max_length=(MAX_DOCUMENT_BYTES * 4) // 3 + 8)


@router.post("/documents/analyze", response_model=AnswerResponse, response_model_exclude_none=True)
async def analyze_document(body: DocumentAnalysisRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    service = getattr(request.app.state, "demo_answer_service", None)
    if service is None:
        unavailable()
    try:
        data = base64.b64decode(body.content_base64, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=422, detail={"code": "invalid_document_encoding"}) from None
    try:
        # PDF parsing and OCR are CPU-bound: keep them off the event loop.
        document = await anyio.to_thread.run_sync(extract_document, data, body.filename)
    except DocumentError as exc:
        raise HTTPException(status_code=422, detail={"code": exc.code}) from None
    question = body.question.strip() or DEFAULT_DOCUMENT_QUESTION
    answer_request = AnswerRequest(question=question, jurisdictions=["HT"], language=body.language, corpora=body.corpora)
    try:
        result = await service.analyze_document(answer_request, document)
    except LLMUnavailable as exc:
        logger.warning("document_analysis_llm_unavailable reason=%s", exc)
        raise HTTPException(status_code=503, detail={"code": "llm_unavailable"}) from None
    except (DemoRetrievalUnavailable, EmbeddingRuntimeNotReady):
        raise HTTPException(status_code=503, detail={"code": "retrieval_not_ready"}) from None
    logger.info("document_analysis kind=%s method=%s pages=%s chars=%d status=%s",
                document.kind, document.method, document.pages, len(document.text), result.get("status"))
    return result
