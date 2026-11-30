from typing import Literal, Protocol

from app.vector_store.models import EmbeddingRecord


class VectorStore(Protocol):
    """Required operations for a future authorized PostgreSQL/pgvector adapter."""

    async def insert_embedding(self, record: EmbeddingRecord) -> Literal["inserted", "already_exists"]: ...

    async def get_by_chunk(
        self, chunk_id: str, *, model_id: str, model_revision: str, preprocessing_version: str
    ) -> EmbeddingRecord | None: ...

    async def get_by_document(self, document_id: str, *, model_id: str, model_revision: str) -> list[EmbeddingRecord]: ...

    async def get_by_passage(self, passage_id: str, *, model_id: str, model_revision: str) -> list[EmbeddingRecord]: ...

    async def deactivate_embedding(
        self, chunk_id: str, *, model_id: str, model_revision: str, authorized_actor_id: str
    ) -> bool: ...
