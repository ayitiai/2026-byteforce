import logging
from contextlib import asynccontextmanager
from uuid import uuid4
from fastapi import FastAPI
from app.api.routes.internal import router
from app.core.config import Settings
from app.embedding.runtime import EmbeddingRuntime
from app.retrieval.service import RetrievalService
from app.retrieval.postgres import PostgresRetrievalRepository
from app.demo.config import DemoSettings
from app.demo.answer import DemoAnswerService
from app.demo.llm import OllamaClient
from app.demo.retrieval import DemoRetrievalRepository
from app.demo.speech import LocalTranscriber


def create_app(settings: Settings | None = None) -> FastAPI:
    configured = settings or Settings.from_env()
    logging.basicConfig(level=getattr(logging, configured.log_level, logging.INFO))
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            yield
        finally:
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
    app.state.demo_answer_service = DemoAnswerService(
        app.state.embedding_runtime,
        app.state.demo_repository,
        OllamaClient(demo.ollama_base_url, demo.ollama_model, demo.ollama_timeout_seconds),
        candidates=demo.candidates,
        top_k=demo.top_k,
    ) if demo.enabled else None
    app.state.transcriber = LocalTranscriber() if demo.enabled else None
    app.include_router(router)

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
