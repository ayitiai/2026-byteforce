import hmac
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

router = APIRouter(prefix="/internal/v1", tags=["internal"])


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


@router.post("/answers", response_model=AnswerResponse)
def answer(body: AnswerRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    unavailable()


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(body: AnalyzeRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    unavailable()


@router.post("/explain", response_model=ExplainResponse)
def explain(body: ExplainRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    unavailable()
