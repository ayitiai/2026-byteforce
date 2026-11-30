from enum import StrEnum

from app.legal_metadata.models import LegalDocumentMetadataV1, LegalStatus, SourceVerificationStatus


class DocumentLifecycle(StrEnum):
    DISCOVERED = "DISCOVERED"
    ACQUIRED = "ACQUIRED"
    PROVENANCE_PENDING = "PROVENANCE_PENDING"
    PROVENANCE_VERIFIED = "PROVENANCE_VERIFIED"
    LEGAL_REVIEW_PENDING = "LEGAL_REVIEW_PENDING"
    LEGAL_VERIFIED = "LEGAL_VERIFIED"
    EXTRACTION_PENDING = "EXTRACTION_PENDING"
    EXTRACTION_REVIEW = "EXTRACTION_REVIEW"
    CHUNK_REVIEW = "CHUNK_REVIEW"
    RAG_ELIGIBLE = "RAG_ELIGIBLE"
    REJECTED = "REJECTED"
    ON_HOLD = "ON_HOLD"


_NEXT = {
    DocumentLifecycle.DISCOVERED: {DocumentLifecycle.ACQUIRED, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.ACQUIRED: {DocumentLifecycle.PROVENANCE_PENDING, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.PROVENANCE_PENDING: {DocumentLifecycle.PROVENANCE_VERIFIED, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.PROVENANCE_VERIFIED: {DocumentLifecycle.LEGAL_REVIEW_PENDING, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.LEGAL_REVIEW_PENDING: {DocumentLifecycle.LEGAL_VERIFIED, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.LEGAL_VERIFIED: {DocumentLifecycle.EXTRACTION_PENDING, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.EXTRACTION_PENDING: {DocumentLifecycle.EXTRACTION_REVIEW, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.EXTRACTION_REVIEW: {DocumentLifecycle.CHUNK_REVIEW, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.CHUNK_REVIEW: {DocumentLifecycle.RAG_ELIGIBLE, DocumentLifecycle.REJECTED, DocumentLifecycle.ON_HOLD},
    DocumentLifecycle.RAG_ELIGIBLE: {DocumentLifecycle.ON_HOLD, DocumentLifecycle.REJECTED},
    DocumentLifecycle.ON_HOLD: set(),
    DocumentLifecycle.REJECTED: set(),
}


def transition_document(
    current: DocumentLifecycle,
    target: DocumentLifecycle,
    *,
    metadata: LegalDocumentMetadataV1 | None = None,
) -> DocumentLifecycle:
    if target not in _NEXT[current]:
        raise ValueError(f"Invalid legal document lifecycle transition: {current.value} -> {target.value}")
    if target != DocumentLifecycle.RAG_ELIGIBLE and target in {
        DocumentLifecycle.PROVENANCE_VERIFIED,
        DocumentLifecycle.LEGAL_VERIFIED,
        DocumentLifecycle.EXTRACTION_REVIEW,
        DocumentLifecycle.CHUNK_REVIEW,
    } and metadata is None:
        raise ValueError(f"Transition to {target.value} requires validated metadata evidence")
    if target == DocumentLifecycle.PROVENANCE_VERIFIED and metadata.provenance.verification_status != SourceVerificationStatus.VERIFIED:
        raise ValueError("Provenance has not been verified")
    if target == DocumentLifecycle.LEGAL_VERIFIED and (
        metadata.applicability.legal_status != LegalStatus.IN_FORCE
        or metadata.applicability.review.status.value != "approved"
    ):
        raise ValueError("Legal applicability has not been approved as in force")
    if target == DocumentLifecycle.EXTRACTION_REVIEW and metadata.extraction.extraction_status.value != "completed":
        raise ValueError("Extraction has not completed")
    if target == DocumentLifecycle.CHUNK_REVIEW and metadata.extraction.segmentation_status.value != "completed":
        raise ValueError("Segmentation has not completed")
    if target == DocumentLifecycle.RAG_ELIGIBLE and (metadata is None or not metadata.eligibility.rag_eligible):
        raise ValueError("RAG eligibility requires the complete approved metadata gate")
    return target
