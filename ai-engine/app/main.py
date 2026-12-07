import os
import asyncio
import logging
import time
from contextlib import asynccontextmanager
from uuid import uuid4
from fastapi import FastAPI
from app.api.routes.internal import router
from app.api.routes.internal_admin import router as admin_router
from app.api.routes.internal_stream import router as stream_router
from app.api.routes.internal_documents import router as documents_router
from app.demo.evaluation import EvaluationRunner
from app.claude.evidence_validation import ClaudeEvidenceValidation
from app.claude.query_expansion import ClaudeQueryExpansion
from app.claude.query_understanding import ClaudeQueryUnderstanding
from app.demo.translation import OpenAITranslator
from app.core.config import Settings
from app.embedding.runtime import EmbeddingRuntime
from app.retrieval.service import RetrievalService
from app.retrieval.postgres import PostgresRetrievalRepository
from app.demo.config import DemoSettings
from app.demo.answer import DemoAnswerService
from app.demo.llm import OllamaClient
from app.demo.retrieval import DemoRetrievalRepository
from app.demo.speech import LocalTranscriber


async def _warm_up_demo(app: FastAPI) -> None:
    logger = logging.getLogger("app.demo.warm_up")
    started = time.perf_counter()
    try:
        await app.state.embedding_runtime.embed_query("préchauffage")
    except Exception as exc:  # a failed warm-up must never stop the engine
        logger.warning("demo_warm_up embedding_failed=%s", type(exc).__name__)
    llm_ready = await app.state.demo_llm.warm_up()
    logger.info("demo_warm_up done ms=%.0f llm_ready=%s", (time.perf_counter() - started) * 1000, llm_ready)


def create_app(settings: Settings | None = None) -> FastAPI:
    configured = settings or Settings.from_env()
    logging.basicConfig(level=getattr(logging, configured.log_level, logging.INFO))
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        warm_up = None
        if app.state.demo_llm is not None:
            # Background load of the local models: startup is not blocked, and the
            # first question does not pay the load time (~35 s for E5 on this CPU).
            warm_up = asyncio.create_task(_warm_up_demo(app))
        try:
            yield
        finally:
            if warm_up is not None and not warm_up.done():
                warm_up.cancel()
            await app.state.retrieval_repository.close()
            if app.state.demo_repository is not None:
                await app.state.demo_repository.close()

    app = FastAPI(title="JuriPredict Private AI Engine", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    app.state.settings = configured
    app.state.embedding_runtime = EmbeddingRuntime(configured)
    app.state.retrieval_repository = PostgresRetrievalRepository(configured.database_url)
    app.state.retrieval_service = RetrievalService(
        app.state.embedding_runtime, app.state.retrieval_repository, configured
    )
    # Hackathon demo mode: off unless AI_ENGINE_DEMO_MODE=unverified_local_demo.
    demo = DemoSettings.from_env()
    app.state.demo_settings = demo
    app.state.demo_repository = DemoRetrievalRepository(demo.database_url) if demo.enabled else None
    app.state.demo_llm = (
        OllamaClient(demo.ollama_base_url, demo.ollama_model, demo.ollama_timeout_seconds, demo.ollama_keep_alive)
        if demo.enabled else None
    )
    app.state.demo_answer_service = DemoAnswerService(
        app.state.embedding_runtime,
        app.state.demo_repository,
        app.state.demo_llm,
        candidates=demo.candidates,
        top_k=demo.top_k,
        passage_chars=demo.passage_chars,
        first_passage_chars=demo.first_passage_chars,
        citation_grounding=demo.citation_grounding,
        translator=OpenAITranslator.from_env() if demo.enabled else None,
        local_creole_translation=os.getenv("AI_ENGINE_LOCAL_CREOLE_TRANSLATION", "true").strip().lower() != "false",
        # Off by default: with the derived 2011 text, the flagship question on the
        # conditions to be President cited the wrong article (pre-event check, 4 Dec 2026).
        constitution_amendment=os.getenv("AI_ENGINE_CONSTITUTION_AMENDMENT", "false").strip().lower() == "true",
        global_split=os.getenv("AI_ENGINE_GLOBAL_SPLIT", "balanced").strip().lower(),
        # Off unless AI_ENGINE_QUERY_UNDERSTANDING=claude and ANTHROPIC_API_KEY are set.
        query_understanding=ClaudeQueryUnderstanding.from_env(),
        # Off unless AI_ENGINE_QUERY_EXPANSION=claude and ANTHROPIC_API_KEY are set.
        query_expansion=ClaudeQueryExpansion.from_env(),
        # Off unless AI_ENGINE_EVIDENCE_VALIDATION=claude and ANTHROPIC_API_KEY are set.
        evidence_validation=ClaudeEvidenceValidation.from_env(),
    ) if demo.enabled else None
    app.state.transcriber = LocalTranscriber() if demo.enabled else None
    app.state.evaluation_runner = EvaluationRunner(
        app.state.demo_answer_service, app.state.demo_repository, app.state.demo_llm
    ) if demo.enabled else None
    app.include_router(router)
    app.include_router(admin_router)
    app.include_router(stream_router)
    app.include_router(documents_router)

    @app.middleware("http")
    async def correlation_id(request, call_next):
        supplied_id = request.headers.get("x-request-id", "")
        valid_id = 0 < len(supplied_id) <= 128 and all(32 <= ord(char) <= 126 for char in supplied_id)
        request_id = supplied_id if valid_id else str(uuid4())
        response = await call_next(request)
        response.headers["x-request-id"] = request_id
        return response

    @app.get("/healthz", include_in_schema=False)
    def healthz():
        return {"status": "ok"}

    return app


app = create_app()
