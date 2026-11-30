from datetime import datetime
from math import isfinite
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictStr, model_validator


class EmbeddingRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    document_id: StrictStr
    passage_id: StrictStr
    chunk_id: StrictStr
    embedding: list[StrictFloat]
    model_id: StrictStr
    model_revision: StrictStr
    model_config_checksum: StrictStr
    dimension: int = Field(ge=1)
    chunker_version: StrictStr
    preprocessing_version: StrictStr
    normalization: Literal["l2"] = "l2"
    language: Literal["fr", "ht"]
    document_checksum: StrictStr
    chunk_checksum: StrictStr
    source_verification_status: Literal["verified"]
    legal_review_status: Literal["approved"]
    rag_eligible: Literal[True]
    created_at: datetime

    @model_validator(mode="after")
    def validate_vector(self):
        if len(self.embedding) != self.dimension:
            raise ValueError("Embedding length must equal dimension")
        if any(not isfinite(value) for value in self.embedding):
            raise ValueError("Embedding values must be finite")
        if abs(sum(value * value for value in self.embedding) ** 0.5 - 1.0) > 1e-3:
            raise ValueError("Embedding must be L2-normalized")
        if (
            re.fullmatch(r"[0-9a-f]{64}", self.document_checksum) is None
            or re.fullmatch(r"[0-9a-f]{64}", self.chunk_checksum) is None
            or re.fullmatch(r"[0-9a-f]{64}", self.model_config_checksum) is None
        ):
            raise ValueError("Model configuration, document, and chunk checksums must be SHA-256 hex digests")
        return self
