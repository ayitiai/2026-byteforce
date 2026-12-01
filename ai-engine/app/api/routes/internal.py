import hmac
import logging
from fastapi import APIRouter, Header, HTTPException, Request, status
from app.contracts.internal import (
    AnswerRequest,
    AnswerResponse,
    AnalyzeRequest,
    AnalyzeResponse,
    ExplainRequest,
    ExplainResponse,
)
from app.retrieval.models import RetrievalRequest, RetrievalResponse
from app.retrieval.service import RetrievalInvalidQuery, RetrievalNotReady
from app.demo.llm import LLMUnavailable
from app.demo.retrieval import DemoRetrievalUnavailable
from app.embedding.runtime import EmbeddingRuntimeNotReady
from app.demo.speech import MAX_AUDIO_BYTES, SpeechUnavailable

router = APIRouter(prefix="/internal/v1", tags=["internal"])
logger = logging.getLogger(__name__)


def authenticate(request: Request, authorization: str | None) -> str:
    configured = request.app.state.settings.service_token
    if not configured:
        raise HTTPException(status_code=503, detail={"code": "ai_engine_not_ready"})
    expected = f"Bearer {configured}"
    if authorization is None or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail={"code": "unauthorized"})
    return ""


def unavailable() -> None:
    # Deliberately no placeholder answer: retrieval and citation-backed generation
    # are not wired until a validated index and real provider are configured.
    raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail={"code": "rag_pipeline_not_ready"})


@router.get("/embedding/status")
def embedding_status(request: Request, authorization: str | None = Header(default=None)):
    """Safe model readiness metadata for the authenticated private caller."""
    authenticate(request, authorization)
    return request.app.state.embedding_runtime.status


@router.post("/retrieve", response_model=RetrievalResponse)
async def retrieve(body: RetrievalRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    try:
        return await request.app.state.retrieval_service.retrieve(body)
    except RetrievalNotReady:
        raise HTTPException(status_code=503, detail={"code": "retrieval_not_ready"}) from None
    except RetrievalInvalidQuery:
        raise HTTPException(status_code=422, detail={"code": "invalid_retrieval_request"}) from None
    except TimeoutError:
        raise HTTPException(status_code=504, detail={"code": "retrieval_timeout"}) from None


@router.post("/answers", response_model=AnswerResponse, response_model_exclude_none=True)
async def answer(body: AnswerRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    service = getattr(request.app.state, "demo_answer_service", None)
    if service is None or body.engine == "pretrained":
        unavailable()
    try:
        return await service.answer(body)
    except LLMUnavailable as exc:
        logger.warning("demo_answer_llm_unavailable reason=%s", exc)
        raise HTTPException(status_code=503, detail={"code": "llm_unavailable"}) from None
    except (DemoRetrievalUnavailable, EmbeddingRuntimeNotReady):
        raise HTTPException(status_code=503, detail={"code": "retrieval_not_ready"}) from None
    except ValueError:
        raise HTTPException(status_code=422, detail={"code": "invalid_question"}) from None


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(body: AnalyzeRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    unavailable()


@router.post("/explain", response_model=ExplainResponse)
def explain(body: ExplainRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    unavailable()


@router.post("/transcribe")
async def transcribe(request: Request, language: str = "fr", authorization: str | None = Header(default=None)):
    """Local speech-to-text (demo mode only). Body: raw audio bytes (webm/ogg/wav/mp3)."""
    authenticate(request, authorization)
    transcriber = getattr(request.app.state, "transcriber", None)
    if transcriber is None:
        raise HTTPException(status_code=503, detail={"code": "speech_not_configured"})
    content_type = request.headers.get("content-type", "")
    if not content_type.startswith("audio/") and content_type != "application/octet-stream":
        raise HTTPException(status_code=415, detail={"code": "unsupported_audio_type"})
    audio = bytearray()
    async for chunk in request.stream():
        audio.extend(chunk)
        if len(audio) > MAX_AUDIO_BYTES:
            raise HTTPException(status_code=413, detail={"code": "audio_too_large"})
    try:
        return await transcriber.transcribe(bytes(audio), language)
    except SpeechUnavailable:
        raise HTTPException(status_code=503, detail={"code": "speech_unavailable"}) from None
    except ValueError:
        raise HTTPException(status_code=422, detail={"code": "invalid_audio"}) from None
