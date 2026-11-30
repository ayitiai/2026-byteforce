from datetime import date, datetime
from enum import StrEnum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, StrictBool, StrictStr, model_validator


SHA256_PATTERN = r"^[0-9a-f]{64}$"


class SourceVerificationStatus(StrEnum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


class LegalStatus(StrEnum):
    PENDING = "pending_legal_review"
    IN_FORCE = "in_force"
    NOT_YET_EFFECTIVE = "not_yet_effective"
    REPEALED = "repealed"
    SUPERSEDED = "superseded"
    UNKNOWN = "unknown"
    REJECTED = "rejected"


class ReviewStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ExtractionStatus(StrEnum):
    NOT_STARTED = "not_started"
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"


class OCRStatus(StrEnum):
    NOT_REQUIRED = "not_required"
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"


class SegmentationStatus(StrEnum):
    NOT_STARTED = "not_started"
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"


class ConsolidationStatus(StrEnum):
    SEPARATE_ACT = "separate_act"
    IN_PROGRESS = "in_progress"
    REVIEWED_CONSOLIDATION = "reviewed_consolidation"
    REJECTED = "rejected"


class RelationshipType(StrEnum):
    AMENDS = "amends"
    AMENDED_BY = "amended_by"
    SUPERSEDES = "supersedes"
    SUPERSEDED_BY = "superseded_by"
    CONSOLIDATES = "consolidates"
    CONSOLIDATED_FROM = "consolidated_from"


class LegalDocumentType(StrEnum):
    CONSTITUTION = "constitution"
    CODE = "code"
    LAW = "law"
    DECREE = "decree"
    REGULATION = "regulation"
    TREATY = "treaty"


class LegalLanguage(StrEnum):
    HT = "ht"
    FR = "fr"
    EN = "en"
    OTHER = "other"


class ExtractionMethod(StrEnum):
    NATIVE_TEXT = "native_text"
    OCR = "ocr"
    MANUAL_TRANSCRIPTION = "manual_transcription"
    MIXED = "mixed"
    UNKNOWN = "unknown"


class EvidenceReference(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    kind: StrictStr = Field(min_length=1, max_length=40)
    reference: StrictStr = Field(min_length=1, max_length=1000)
    subject_sha256: StrictStr | None = Field(pattern=SHA256_PATTERN)

    @model_validator(mode="after")
    def non_blank_evidence(self):
        if not self.kind.strip() or not self.reference.strip():
            raise ValueError("Evidence kind and reference must be non-empty")
        return self


class ReviewDecision(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    status: ReviewStatus
    reviewer_id: StrictStr | None = Field(max_length=200)
    reviewed_at: datetime | None
    evidence: list[EvidenceReference]
    rejection_reason: StrictStr | None = Field(max_length=2000)

    @model_validator(mode="after")
    def review_is_auditable(self):
        if self.status == ReviewStatus.PENDING:
            if self.reviewer_id is not None or self.reviewed_at is not None or self.evidence:
                raise ValueError("Pending reviews cannot carry an approval or rejection attestation")
        else:
            if not self.reviewer_id or self.reviewed_at is None or not self.evidence:
                raise ValueError("Completed reviews require reviewer identity, timestamp, and evidence")
            if self.status == ReviewStatus.REJECTED and not self.rejection_reason:
                raise ValueError("Rejected reviews require a rejection reason")
            if self.status == ReviewStatus.APPROVED and self.rejection_reason is not None:
                raise ValueError("Approved reviews cannot carry a rejection reason")
        return self


class DocumentRelationship(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    relationship: RelationshipType
    related_source_identifier: StrictStr = Field(min_length=1, max_length=200)
    legal_effect_review: ReviewDecision


class SourceProvenanceV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    source_identifier: StrictStr = Field(min_length=1, max_length=200)
    official_source_url: HttpUrl | None
    issuing_institution: StrictStr | None = Field(max_length=300)
    document_title: StrictStr = Field(min_length=1, max_length=500)
    original_filename: StrictStr | None = Field(max_length=260)
    source_sha256: StrictStr | None = Field(pattern=SHA256_PATTERN)
    acquisition_date: date | None
    verification_status: SourceVerificationStatus
    verification_evidence: list[EvidenceReference]
    verification_reviewer_id: StrictStr | None = Field(max_length=200)
    verification_reviewed_at: datetime | None
    verification_rejection_reason: StrictStr | None = Field(max_length=2000)
    document_version: StrictStr | None = Field(max_length=200)

    @model_validator(mode="after")
    def provenance_verification_requires_evidence(self):
        if self.verification_status == SourceVerificationStatus.VERIFIED:
            if not self.source_sha256 or not self.original_filename or not self.issuing_institution or self.acquisition_date is None:
                raise ValueError("Verified provenance requires file identity, hash, and acquisition date")
            if not self.verification_reviewer_id or self.verification_reviewed_at is None or not self.verification_evidence:
                raise ValueError("Verified provenance requires reviewer identity, timestamp, and evidence")
            if not any(item.subject_sha256 == self.source_sha256 for item in self.verification_evidence):
                raise ValueError("Verified provenance needs evidence bound to the exact source file hash")
            if self.verification_rejection_reason is not None:
                raise ValueError("Verified provenance cannot include a rejection reason")
        elif self.verification_status == SourceVerificationStatus.PENDING:
            if self.verification_reviewer_id is not None or self.verification_reviewed_at is not None or self.verification_evidence:
                raise ValueError("Pending provenance cannot carry a verification attestation")
        else:
            if not self.verification_reviewer_id or self.verification_reviewed_at is None or not self.verification_evidence or not self.verification_rejection_reason:
                raise ValueError("Rejected provenance requires reviewer, timestamp, evidence, and reason")
        return self


class LegalApplicabilityV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    jurisdiction: Literal["HT"]
    document_type: LegalDocumentType
    publication_date: date | None
    effective_date: date | None
    repeal_date: date | None
    legal_status: LegalStatus
    review: ReviewDecision
    amendment_relationships: list[DocumentRelationship]
    supersession_relationships: list[DocumentRelationship]
    consolidation_status: ConsolidationStatus

    @model_validator(mode="after")
    def legal_state_matches_review(self):
        definitive = {
            LegalStatus.IN_FORCE, LegalStatus.NOT_YET_EFFECTIVE, LegalStatus.REPEALED,
            LegalStatus.SUPERSEDED,
        }
        if self.legal_status in definitive and self.review.status != ReviewStatus.APPROVED:
            raise ValueError("A definitive legal status requires an approved legal review")
        if self.legal_status == LegalStatus.PENDING and self.review.status == ReviewStatus.APPROVED:
            raise ValueError("Pending legal applicability cannot have an approved review")
        if self.legal_status == LegalStatus.REJECTED and self.review.status != ReviewStatus.REJECTED:
            raise ValueError("Rejected legal applicability requires a rejected legal review")
        if self.review.status == ReviewStatus.REJECTED and self.legal_status != LegalStatus.REJECTED:
            raise ValueError("A rejected legal review must carry legal_status=rejected")
        return self


class ExtractionQualityV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    extraction_status: ExtractionStatus
    ocr_status: OCRStatus
    ocr_review: ReviewDecision
    extraction_review: ReviewDecision
    language: LegalLanguage
    language_detail: StrictStr | None = Field(max_length=100)
    page_count: int | None = Field(ge=1)
    segmentation_status: SegmentationStatus
    chunk_review: ReviewDecision

    @model_validator(mode="after")
    def other_language_requires_detail(self):
        if self.language == LegalLanguage.OTHER and not self.language_detail:
            raise ValueError("language_detail is required for language=other")
        if self.language != LegalLanguage.OTHER and self.language_detail is not None:
            raise ValueError("language_detail is only valid for language=other")
        return self


class EligibilityDecisionV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    rag_eligible: StrictBool
    decision: Literal["pending", "eligible", "rejected"]
    reviewer_id: StrictStr | None = Field(max_length=200)
    decided_at: datetime | None
    evidence: list[EvidenceReference]
    rejection_reason: StrictStr | None = Field(max_length=2000)

    @model_validator(mode="after")
    def decision_is_auditable(self):
        if self.rag_eligible != (self.decision == "eligible"):
            raise ValueError("rag_eligible must exactly match an explicit eligible decision")
        if self.decision == "pending":
            if self.reviewer_id is not None or self.decided_at is not None or self.evidence:
                raise ValueError("Pending eligibility cannot carry approval evidence")
        else:
            if not self.reviewer_id or self.decided_at is None or not self.evidence:
                raise ValueError("Eligibility decisions require reviewer, timestamp, and evidence")
            if self.decision == "rejected" and not self.rejection_reason:
                raise ValueError("Rejected eligibility decisions require a reason")
        return self


class LegalDocumentMetadataV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    schema_version: Literal["legal-document-metadata/v1"]
    provenance: SourceProvenanceV1
    applicability: LegalApplicabilityV1
    extraction: ExtractionQualityV1
    eligibility: EligibilityDecisionV1

    @model_validator(mode="after")
    def eligible_document_has_all_approved_gates(self):
        if not self.eligibility.rag_eligible:
            return self
        source = self.provenance
        legal = self.applicability
        quality = self.extraction
        if source.verification_status != SourceVerificationStatus.VERIFIED:
            raise ValueError("RAG eligibility requires verified source provenance")
        if legal.review.status != ReviewStatus.APPROVED or legal.legal_status != LegalStatus.IN_FORCE:
            raise ValueError("RAG eligibility requires approved current-law review")
        if legal.consolidation_status in {ConsolidationStatus.IN_PROGRESS, ConsolidationStatus.REJECTED}:
            raise ValueError("RAG eligibility requires a stable act or reviewed consolidation")
        relationships = (*legal.amendment_relationships, *legal.supersession_relationships)
        if any(item.legal_effect_review.status != ReviewStatus.APPROVED for item in relationships):
            raise ValueError("All declared amendment/supersession relationships must be legally reviewed")
        if quality.extraction_status != ExtractionStatus.COMPLETED:
            raise ValueError("RAG eligibility requires completed extraction")
        if quality.ocr_status not in {OCRStatus.NOT_REQUIRED, OCRStatus.COMPLETED}:
            raise ValueError("RAG eligibility requires completed OCR or explicit not_required status")
        if quality.ocr_status == OCRStatus.COMPLETED and quality.ocr_review.status != ReviewStatus.APPROVED:
            raise ValueError("Completed OCR requires an approved OCR review")
        if quality.extraction_review.status != ReviewStatus.APPROVED:
            raise ValueError("RAG eligibility requires approved extraction review")
        if quality.segmentation_status != SegmentationStatus.COMPLETED or quality.chunk_review.status != ReviewStatus.APPROVED:
            raise ValueError("RAG eligibility requires completed segmentation and approved chunk review")
        if quality.page_count is None or source.document_version is None:
            raise ValueError("RAG eligibility requires page count and document version")
        if self.eligibility.decision != "eligible":
            raise ValueError("RAG eligibility requires an explicit eligibility approval")
        reviews = [legal.review, quality.extraction_review, quality.chunk_review, self.eligibility]
        if quality.ocr_status == OCRStatus.COMPLETED:
            reviews.append(quality.ocr_review)
        reviews.extend(item.legal_effect_review for item in relationships)
        if any(not any(item.subject_sha256 == source.source_sha256 for item in review.evidence) for review in reviews):
            raise ValueError("Every legal, extraction, OCR, relationship, chunk, and RAG decision needs evidence bound to this file hash")
        return self


class ChunkProvenanceV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    chunk_id: UUID
    document_id: UUID
    source_identifier: StrictStr = Field(min_length=1, max_length=200)
    source_sha256: StrictStr = Field(pattern=SHA256_PATTERN)
    document_version: StrictStr = Field(min_length=1, max_length=200)
    article_reference: StrictStr | None = Field(max_length=200)
    page_start: int = Field(ge=1)
    page_end: int = Field(ge=1)
    language: LegalLanguage
    extraction_method: ExtractionMethod
    text_sha256: StrictStr = Field(pattern=SHA256_PATTERN)
    chunk_review: ReviewDecision

    @model_validator(mode="after")
    def page_range_is_valid(self):
        if self.page_end < self.page_start:
            raise ValueError("page_end must be greater than or equal to page_start")
        return self


class EmbeddingProvenanceV1(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    chunk_id: UUID
    source_sha256: StrictStr = Field(pattern=SHA256_PATTERN)
    document_version: StrictStr = Field(min_length=1, max_length=200)
    chunk_sha256: StrictStr = Field(pattern=SHA256_PATTERN)
    embedding_model: StrictStr = Field(min_length=1, max_length=200)
    model_revision: StrictStr = Field(min_length=1, max_length=100)


def chunk_is_eligible(chunk: ChunkProvenanceV1, parent: LegalDocumentMetadataV1) -> bool:
    return (
        parent.eligibility.rag_eligible
        and parent.provenance.source_identifier == chunk.source_identifier
        and parent.provenance.source_sha256 == chunk.source_sha256
        and parent.provenance.document_version == chunk.document_version
        and chunk.chunk_review.status == ReviewStatus.APPROVED
        and any(item.subject_sha256 == parent.provenance.source_sha256 for item in chunk.chunk_review.evidence)
    )


def embedding_is_current(embedding: EmbeddingProvenanceV1, chunk: ChunkProvenanceV1, parent: LegalDocumentMetadataV1) -> bool:
    return (
        embedding.chunk_id == chunk.chunk_id
        and embedding.source_sha256 == chunk.source_sha256 == parent.provenance.source_sha256
        and embedding.document_version == chunk.document_version == parent.provenance.document_version
        and embedding.chunk_sha256 == chunk.text_sha256
    )
