"""Private streaming variant of /internal/v1/answers (Server-Sent Events).

Event contract (one JSON object per `data:` line):
  start     {"request_id"}                       — request accepted
  stage     {"stage", ...}                       — progress (retrieving, retrieved,
                                                   generating, generated,
                                                   validating_citations, ...)
  token     {"text"}                             — PROVISIONAL answer text, never
                                                   validated, without citations
  complete  AnswerResponse                       — final result, after the full
                                                   validation pipeline (citations,
                                                   legal warnings, abstention)
  error     {"code", "message"}                  — safe code; nothing partial is
                                                   ever presented as an answer
SSE comments (": keep-alive") are sent while the model reads the prompt.
Cancelling the request (client disconnect) cancels the generation.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid

from fastapi import APIRouter, Header, Request
from fastapi.responses import StreamingResponse
from pydantic import ValidationError

from app.api.routes.internal import authenticate, unavailable
from app.contracts.internal import AnswerRequest, AnswerResponse
from app.demo.llm import LLMUnavailable
from app.demo.retrieval import DemoRetrievalUnavailable
from app.embedding.runtime import EmbeddingRuntimeNotReady

router = APIRouter(prefix="/internal/v1", tags=["internal"])
logger = logging.getLogger(__name__)

HEARTBEAT_SECONDS = 10.0
ERRORS = {
    "llm_unavailable": "Le modèle de langage local est indisponible ou n’a pas terminé sa réponse. Aucune réponse n’a été générée.",
    "retrieval_not_ready": "La recherche dans le corpus est indisponible. Aucune réponse n’a été générée.",
    "invalid_question": "La question n’a pas pu être traitée.",
    "internal_error": "Une erreur interne a interrompu la réponse. Aucune réponse n’a été générée.",
}


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/answers/stream")
async def answer_stream(body: AnswerRequest, request: Request, authorization: str | None = Header(default=None)):
    authenticate(request, authorization)
    service = getattr(request.app.state, "demo_answer_service", None)
    if service is None or body.engine == "pretrained":
        unavailable()
    request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
    queue: asyncio.Queue = asyncio.Queue()
    started = time.perf_counter()
    marks: dict[str, float] = {}

    async def emit(event: str, data: dict) -> None:
        if event == "token" and "first_token" not in marks:
            marks["first_token"] = time.perf_counter() - started
        await queue.put((event, data))

    async def run() -> None:
        try:
            result = await service.answer(body, on_event=emit)
            # Same contract as the non-streaming route (response_model there).
            final = AnswerResponse.model_validate(result).model_dump(exclude_none=True)
            await queue.put(("complete", final))
        except asyncio.CancelledError:
            raise
        except LLMUnavailable as exc:
            logger.warning("demo_answer_stream_llm_unavailable reason=%s", exc)
            await queue.put(("error", {"code": "llm_unavailable", "message": ERRORS["llm_unavailable"]}))
        except (DemoRetrievalUnavailable, EmbeddingRuntimeNotReady):
            await queue.put(("error", {"code": "retrieval_not_ready", "message": ERRORS["retrieval_not_ready"]}))
        except ValidationError:
            logger.exception("demo_answer_stream_invalid_result")
            await queue.put(("error", {"code": "internal_error", "message": ERRORS["internal_error"]}))
        except ValueError:
            await queue.put(("error", {"code": "invalid_question", "message": ERRORS["invalid_question"]}))
        except Exception:
            logger.exception("demo_answer_stream_failed")
            await queue.put(("error", {"code": "internal_error", "message": ERRORS["internal_error"]}))
        finally:
            await queue.put(None)

    task = asyncio.create_task(run())

    async def events():
        outcome = "cancelled"
        try:
            yield sse("start", {"request_id": request_id})
            while True:
                try:
                    item = await asyncio.wait_for(queue.get(), timeout=HEARTBEAT_SECONDS)
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
                    continue
                if item is None:
                    break
                event, data = item
                if event in ("complete", "error"):
                    outcome = event
                yield sse(event, data)
        finally:
            if not task.done():
                task.cancel()  # client gone: stop retrieval/generation (closes the Ollama stream)
            logger.info(
                "demo_answer_stream outcome=%s first_token_ms=%s total_ms=%.0f",
                outcome, None if "first_token" not in marks else round(marks["first_token"] * 1000),
                (time.perf_counter() - started) * 1000,
            )

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no", "X-Request-Id": request_id},
    )
