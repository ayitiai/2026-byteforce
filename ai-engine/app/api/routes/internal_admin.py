"""Private admin operations on the demo RAG pipeline (service token, NestJS only).

NestJS enforces user roles, permissions, MFA and audit; this router only trusts
the service token. Every operation is real: no simulated model, job or score.
Runtime settings are kept in memory and reset when the engine restarts.
"""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Header, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field

from app.api.routes.internal import authenticate
from app.demo.evaluation import EvaluationBusy
from app.demo.llm import LLMUnavailable
from app.demo.retrieval import DemoRetrievalUnavailable
from app.embedding.runtime import EmbeddingRuntimeNotReady

router = APIRouter(prefix="/internal/v1/admin/rag", tags=["internal-admin"])

CorpusId = Literal["GLOBAL_MULTI_CORPUS_RAG", "CONSTITUTIONAL_RAG", "PENAL_RAG"]


class SettingsPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    llm_model: str | None = Field(default=None, min_length=1, max_length=200)
    temperature: float | None = Field(default=None, ge=0, le=1)
    top_k: int | None = Field(default=None, ge=1, le=8)
    passage_chars: int | None = Field(default=None, ge=200, le=1500)
    first_passage_chars: int | None = Field(default=None, ge=400, le=2000)
    citation_grounding: bool | None = None
    answer_words: int | None = Field(default=None, ge=60, le=200)


class RetrievalTest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: str = Field(min_length=3, max_length=1000)
    corpus: CorpusId = "GLOBAL_MULTI_CORPUS_RAG"
    top_k: int = Field(default=4, ge=1, le=20)
    language: Literal["fr", "ht"] = "fr"
    translated_query: str | None = Field(default=None, min_length=3, max_length=1000)


class EvaluationStart(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=100)
    kind: Literal["retrieval", "answers", "answers_creole"]


def _state(request: Request):
    service = getattr(request.app.state, "demo_answer_service", None)
    if service is None:
        raise HTTPException(status_code=503, detail={"code": "rag_pipeline_not_ready"})
    return service, request.app.state.demo_llm, request.app.state.evaluation_runner


def _settings(service, llm) -> dict:
    return {**service.settings, "llm_model": llm.model, "temperature": llm.temperature, "abstain_without_sources": True}


@router.get("/models")
async def models(request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    _, llm, _ = _state(request)
    try:
        installed = await llm.installed_models()
    except LLMUnavailable:
        raise HTTPException(status_code=503, detail={"code": "llm_unavailable"}) from None
    settings = request.app.state.settings
    return {
        "active_llm": llm.model,
        "llms": installed,
        "embedding": {"model_id": settings.embedding_model_id, "revision": settings.embedding_model_revision},
        "transcription": {"model": "faster-whisper-small"} if getattr(request.app.state, "transcriber", None) else None,
    }


@router.get("/settings")
def get_settings(request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    service, llm, _ = _state(request)
    return _settings(service, llm)


@router.patch("/settings")
async def patch_settings(body: SettingsPatch, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    service, llm, _ = _state(request)
    if body.llm_model is not None:
        try:
            installed = {m["name"] for m in await llm.installed_models()}
        except LLMUnavailable:
            raise HTTPException(status_code=503, detail={"code": "llm_unavailable"}) from None
        if body.llm_model not in installed:
            raise HTTPException(status_code=422, detail={"code": "llm_model_not_installed"})
    first = body.first_passage_chars or service.settings["first_passage_chars"]
    other = body.passage_chars or service.settings["passage_chars"]
    if first < other:
        raise HTTPException(status_code=422, detail={"code": "first_passage_shorter_than_others"})
    previous_model = llm.model
    llm.configure(model=body.llm_model, temperature=body.temperature)
    service.configure(top_k=body.top_k, passage_chars=body.passage_chars, first_passage_chars=body.first_passage_chars,
                      citation_grounding=body.citation_grounding, answer_words=body.answer_words)
    if body.llm_model is not None and body.llm_model != previous_model:
        await llm.unload(previous_model)
    return _settings(service, llm)


@router.post("/retrieval-test")
async def retrieval_test(body: RetrievalTest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    service, _, _ = _state(request)
    try:
        passages, routed = await service.search(
            body.query, [body.corpus], body.top_k, language=body.language,
            translated_question=body.translated_query,
        )
    except (DemoRetrievalUnavailable, EmbeddingRuntimeNotReady):
        raise HTTPException(status_code=503, detail={"code": "retrieval_not_ready"}) from None
    return {
        "corpus_inferred": routed,
        "passages": [
            {
                "id": p["chunk_id"], "document": p["document_title"], "article": p["article_label"],
                "corpus": p["corpus_id"], "pages": [p["page_start"], p["page_end"]],
                "excerpt": p["content"][:400], "score": round(p["rrf_score"], 4),
            }
            for p in passages
        ],
    }


@router.get("/evaluations")
async def list_evaluations(request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    _, _, runner = _state(request)
    return {"items": runner.jobs}


@router.post("/evaluations", status_code=status.HTTP_202_ACCEPTED)
async def start_evaluation(body: EvaluationStart, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    _, _, runner = _state(request)
    try:
        return runner.start(body.name, body.kind)
    except EvaluationBusy:
        raise HTTPException(status_code=409, detail={"code": "evaluation_already_running"}) from None
