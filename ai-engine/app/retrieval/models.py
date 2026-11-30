from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictStr, model_validator


class RetrievalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    contract_version: Literal["legal-retrieval/v1"]
    query: StrictStr = Field(min_length=1, max_length=500)
    jurisdictions: list[Literal["HT"]] = Field(default_factory=lambda: ["HT"], min_length=1, max_length=1)
    document_types: list[Literal["constitution", "code", "law", "decree", "regulation", "treaty"]] | None = Field(default=None, max_length=8)
    language: Literal["ht", "fr", "en"]
    as_of: date = Field(default_factory=date.today)
    top_k: int = Field(default=10, ge=1, le=50)

    @model_validator(mode="after")
    def validate_content(self):
        if not self.query.strip():
            raise ValueError("query must contain non-whitespace text")
        if not any(character.isalnum() for character in self.query):
            raise ValueError("query must contain at least one letter or number")
        return self


class RetrievalPassage(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    chunk_id: str
    document_id: str
    document_title: str
    document_type: str | None = None
    article_reference: str | None = None
    page_number: int | None = None
    language: str | None = None
    content: str
    source_hash: str | None = None
    document_version: str | None = None
    legal_status: str | None = None
    vector_rank: int | None = None
    lexical_rank: int | None = None
    rrf_score: float | None = None
    final_rank: int | None = None
    embedding_model: str | None = None
    embedding_model_revision: str | None = None


class RetrievalTimings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    query_embedding_ms: float
    vector_search_ms: float
    lexical_search_ms: float
    hybrid_fusion_ms: float
    total_ms: float
    eligible_document_count: int
    retrieved_passage_count: int
    model_revision: str


class RetrievalResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    contract_version: Literal["legal-retrieval/v1"]
    dense: list[RetrievalPassage]
    lexical: list[RetrievalPassage]
    hybrid: list[RetrievalPassage]
    timings: RetrievalTimings
