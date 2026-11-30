from datetime import date, datetime, timezone
from enum import StrEnum
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class IngestionStatus(StrEnum):
    RECEIVED = "received"
    VALIDATED = "validated"
    EXTRACTING = "extracting"
    EXTRACTED = "extracted"
    NEEDS_REVIEW = "needs_review"
    READY_FOR_CHUNKING = "ready_for_chunking"
    CHUNKED = "chunked"
    FAILED = "failed"


class VerificationStatus(StrEnum):
    PENDING = "pending"
    VERIFIED = "verified"


class LegalStatus(StrEnum):
    IN_FORCE = "in_force"
    HISTORICAL = "historical"
    PENDING_LEGAL_REVIEW = "pending_legal_review"
    UNKNOWN = "unknown"


class IndexStatus(StrEnum):
    NOT_INDEXED = "not_indexed"
    INDEXED = "indexed"


class OCRStatus(StrEnum):
    NOT_REQUIRED = "not_required"
    PENDING_HUMAN_REVIEW = "pending_human_review"
    REVIEWED = "reviewed"
    FAILED = "failed"


class SourceMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source_id: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=500)
    jurisdiction: str = Field(min_length=2, max_length=10)
    language: Literal["fr", "ht"] = "fr"
    version: str = Field(min_length=1, max_length=200)
    publication_date: date | None = None
    source_url: str | None = None
    verification_status: VerificationStatus = VerificationStatus.PENDING
    legal_status: LegalStatus = LegalStatus.UNKNOWN
    verified_by: str | None = None
    verified_at: datetime | None = None
    legal_reviewed_by: str | None = None
    legal_reviewed_at: datetime | None = None
    rag_eligible: bool = False
    rag_eligible_by: str | None = None
    rag_eligible_at: datetime | None = None
    source_sha256: str | None = None

    @model_validator(mode="after")
    def verified_source_has_audit_identity(self):
        if self.verification_status == VerificationStatus.VERIFIED and not (self.verified_by and self.verified_at):
            raise ValueError("Verified sources require reviewer identity and timestamp")
        if self.rag_eligible and not (
            self.verification_status == VerificationStatus.VERIFIED
            and self.legal_status == LegalStatus.IN_FORCE
            and self.legal_reviewed_by
            and self.legal_reviewed_at
            and self.rag_eligible_by
            and self.rag_eligible_at
        ):
            raise ValueError("RAG eligibility requires verified identity, approved legal review, and named reviewers")
        return self


class ExtractedPage(BaseModel):
    page_number: int = Field(ge=1)
    text: str
    text_sha256: str
    text_char_count: int = Field(ge=0)
    has_native_text: bool


class IngestionRecord(BaseModel):
    source: SourceMetadata
    original_filename: str
    byte_size: int = Field(ge=1)
    page_count: int = Field(ge=1)
    ingestion_status: IngestionStatus
    index_status: IndexStatus = IndexStatus.NOT_INDEXED
    status_history: list[IngestionStatus] = Field(default_factory=list)
    human_reviewed_by: str | None = None
    human_reviewed_at: datetime | None = None
    extraction_method: str
    ocr_status: OCRStatus = OCRStatus.NOT_REQUIRED
    pages: list[ExtractedPage]
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    warnings: list[str] = Field(default_factory=list)

    @property
    def human_reviewed(self) -> bool:
        return self.human_reviewed_by is not None and self.human_reviewed_at is not None

    @property
    def retrieval_eligible(self) -> bool:
        return (
            self.source.verification_status == VerificationStatus.VERIFIED
            and self.source.legal_status == LegalStatus.IN_FORCE
            and self.source.legal_reviewed_by is not None
            and self.source.legal_reviewed_at is not None
            and self.source.rag_eligible
            and self.ingestion_status == IngestionStatus.CHUNKED
            and self.index_status == IndexStatus.INDEXED
        )

    @model_validator(mode="after")
    def page_count_matches_extracted_pages(self):
        if self.page_count != len(self.pages):
            raise ValueError("page_count must match extracted page records")
        return self
