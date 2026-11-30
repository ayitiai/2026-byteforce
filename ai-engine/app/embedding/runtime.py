from __future__ import annotations

import asyncio
from functools import partial
from pathlib import Path
from threading import Lock
from typing import Any

import anyio

from app.core.config import Settings
from app.embedding.multilingual_e5_small import MODEL_ID, MultilingualE5SmallProvider


class EmbeddingRuntimeNotReady(RuntimeError):
    pass


class EmbeddingRuntime:
    """Process-scoped, lazy E5 loader with bounded CPU work and no downloads."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        configured = (settings.embedding_model_id, settings.embedding_model_revision, settings.embedding_cache_dir)
        self._configured = any(configured)
        if self._configured and not all(configured):
            raise ValueError("Embedding model id, immutable revision, and local cache directory must be configured together")
        if self._configured and settings.embedding_model_id != MODEL_ID:
            raise ValueError(f"Only the configured model {MODEL_ID} is currently supported")
        self._provider: MultilingualE5SmallProvider | None = None
        self._load_error: str | None = None
        self._load_lock = Lock()
        self._inference_slots = asyncio.Semaphore(settings.embedding_max_concurrency)

    @property
    def status(self) -> dict[str, Any]:
        provider = self._provider
        return {
            "status": "disabled" if not self._configured else "loaded" if provider else "error" if self._load_error else "not_loaded",
            "model_id": self._settings.embedding_model_id or None,
            "model_revision": self._settings.embedding_model_revision or None,
            "dimension": provider.dimension if provider else None,
            "max_sequence_length": provider.max_sequence_length if provider else None,
            "config_checksum": provider.config_checksum if provider else None,
            "load_error": self._load_error,
        }

    async def embed_query(self, text: str) -> list[float]:
        async with self._inference_slots:
            return await anyio.to_thread.run_sync(partial(self._embed_query_sync, text))

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            raise ValueError("Document batch must not be empty")
        if len(texts) > self._settings.embedding_batch_size:
            raise ValueError("Document batch exceeds configured maximum batch size")
        async with self._inference_slots:
            return await anyio.to_thread.run_sync(partial(self._embed_documents_sync, texts))

    def _embed_query_sync(self, text: str) -> list[float]:
        return self._provider_sync().embed_query(text)

    def _embed_documents_sync(self, texts: list[str]) -> list[list[float]]:
        return self._provider_sync().embed_documents(texts)

    def _provider_sync(self) -> MultilingualE5SmallProvider:
        if not self._configured:
            raise EmbeddingRuntimeNotReady("Embedding provider is disabled")
        if self._provider is not None:
            return self._provider
        with self._load_lock:
            if self._provider is not None:
                return self._provider
            try:
                provider = MultilingualE5SmallProvider.from_local_cache(
                    model_id=self._settings.embedding_model_id,
                    model_revision=self._settings.embedding_model_revision,
                    cache_dir=Path(self._settings.embedding_cache_dir),
                    batch_size=self._settings.embedding_batch_size,
                )
            except Exception as exc:
                self._load_error = type(exc).__name__
                raise EmbeddingRuntimeNotReady("Configured local embedding model could not be loaded") from exc
            self._provider = provider
            self._load_error = None
            return provider
