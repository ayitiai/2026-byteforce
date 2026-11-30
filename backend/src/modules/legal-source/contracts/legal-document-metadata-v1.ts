/** Versioned NestJS-side mirror of the AI Engine legal metadata contract. */
export const LEGAL_DOCUMENT_METADATA_VERSION = 'legal-document-metadata/v1' as const;

export const SOURCE_VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'] as const;
export const LEGAL_STATUSES = [
  'pending_legal_review', 'in_force', 'not_yet_effective', 'repealed', 'superseded', 'unknown', 'rejected',
] as const;
export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
export const EXTRACTION_STATUSES = ['not_started', 'pending', 'completed', 'failed'] as const;
export const OCR_STATUSES = ['not_required', 'pending', 'completed', 'failed'] as const;
export const SEGMENTATION_STATUSES = ['not_started', 'pending', 'completed', 'failed'] as const;
export const CONSOLIDATION_STATUSES = ['separate_act', 'in_progress', 'reviewed_consolidation', 'rejected'] as const;
export const LEGAL_DOCUMENT_TYPES = ['constitution', 'code', 'law', 'decree', 'regulation', 'treaty'] as const;
export const LEGAL_LANGUAGES = ['ht', 'fr', 'en', 'other'] as const;
export const DOCUMENT_RELATIONSHIPS = [
  'amends', 'amended_by', 'supersedes', 'superseded_by', 'consolidates', 'consolidated_from',
] as const;

export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type LegalStatus = (typeof LEGAL_STATUSES)[number];

export interface EvidenceReferenceV1 {
  kind: string;
  reference: string;
  subject_sha256: string | null;
}

export interface ReviewDecisionV1 {
  status: ReviewStatus;
  reviewer_id: string | null;
  reviewed_at: string | null;
  evidence: EvidenceReferenceV1[];
  rejection_reason: string | null;
}

export interface EligibilityDecisionV1 {
  rag_eligible: boolean;
  decision: 'pending' | 'eligible' | 'rejected';
  reviewer_id: string | null;
  decided_at: string | null;
  evidence: EvidenceReferenceV1[];
  rejection_reason: string | null;
}

export interface LegalDocumentMetadataV1 {
  schema_version: typeof LEGAL_DOCUMENT_METADATA_VERSION;
  provenance: {
    source_identifier: string;
    official_source_url: string | null;
    issuing_institution: string | null;
    document_title: string;
    original_filename: string | null;
    source_sha256: string | null;
    acquisition_date: string | null;
    verification_status: (typeof SOURCE_VERIFICATION_STATUSES)[number];
    verification_evidence: EvidenceReferenceV1[];
    verification_reviewer_id: string | null;
    verification_reviewed_at: string | null;
    document_version: string | null;
  };
  applicability: {
    jurisdiction: 'HT';
    document_type: (typeof LEGAL_DOCUMENT_TYPES)[number];
    publication_date: string | null;
    effective_date: string | null;
    repeal_date: string | null;
    legal_status: LegalStatus;
    review: ReviewDecisionV1;
    amendment_relationships: DocumentRelationshipV1[];
    supersession_relationships: DocumentRelationshipV1[];
    consolidation_status: (typeof CONSOLIDATION_STATUSES)[number];
  };
  extraction: {
    extraction_status: (typeof EXTRACTION_STATUSES)[number];
    ocr_status: (typeof OCR_STATUSES)[number];
    ocr_review: ReviewDecisionV1;
    extraction_review: ReviewDecisionV1;
    language: (typeof LEGAL_LANGUAGES)[number];
    language_detail: string | null;
    page_count: number | null;
    segmentation_status: (typeof SEGMENTATION_STATUSES)[number];
    chunk_review: ReviewDecisionV1;
  };
  eligibility: EligibilityDecisionV1;
}

/** Eligibility is inherited only after every parent-document decision is explicit and auditable. */
export function isRagEligibleMetadataV1(metadata: LegalDocumentMetadataV1): boolean {
  const { provenance, applicability, extraction, eligibility } = metadata;
  const hash = provenance.source_sha256;
  if (!hash || !/^[0-9a-f]{64}$/.test(hash) || !provenance.original_filename || !provenance.document_version) return false;
  if (provenance.verification_status !== 'verified' || !provenance.verification_reviewer_id || !provenance.verification_reviewed_at) return false;
  if (!provenance.verification_evidence.some((item) => item.subject_sha256 === hash)) return false;
  if (applicability.legal_status !== 'in_force' || applicability.review.status !== 'approved') return false;
  if (applicability.consolidation_status === 'in_progress' || applicability.consolidation_status === 'rejected') return false;
  const relationships = [...applicability.amendment_relationships, ...applicability.supersession_relationships];
  if (relationships.some((item) => !isApproved(item.legal_effect_review, hash))) return false;
  if (extraction.extraction_status !== 'completed' || extraction.segmentation_status !== 'completed') return false;
  if (extraction.ocr_status !== 'not_required' && extraction.ocr_status !== 'completed') return false;
  if (extraction.ocr_status === 'completed' && !isApproved(extraction.ocr_review, hash)) return false;
  if (!isApproved(extraction.extraction_review, hash) || !isApproved(extraction.chunk_review, hash)) return false;
  if (extraction.page_count === null || extraction.page_count < 1) return false;
  if (!isApproved(applicability.review, hash)) return false;
  return eligibility.rag_eligible && eligibility.decision === 'eligible' &&
    !!eligibility.reviewer_id && !!eligibility.decided_at && hashBound(eligibility, hash);
}

function hashBound(review: { evidence: EvidenceReferenceV1[] }, hash: string): boolean {
  return review.evidence.some((item) => item.subject_sha256 === hash);
}

function isApproved(review: ReviewDecisionV1, hash: string): boolean {
  return review.status === 'approved' && !!review.reviewer_id && !!review.reviewed_at && hashBound(review, hash);
}

export interface DocumentRelationshipV1 {
  relationship: (typeof DOCUMENT_RELATIONSHIPS)[number];
  related_source_identifier: string;
  legal_effect_review: ReviewDecisionV1;
}

export interface InternalRetrievalRequestV1 {
  contract_version: 'legal-retrieval/v1';
  query: string;
  jurisdictions: ['HT'];
  document_types?: (typeof LEGAL_DOCUMENT_TYPES)[number][] | null;
  language: 'ht' | 'fr' | 'en';
  as_of?: string;
  top_k?: number;
}

export interface RetrievedPassageV1 {
  chunk_id: string;
  document_id: string;
  document_title: string;
  document_type: string | null;
  article_reference: string | null;
  page_number: number | null;
  language: string | null;
  content: string;
  source_hash: string | null;
  document_version: string | null;
  legal_status: string | null;
  vector_rank: number | null;
  lexical_rank: number | null;
  rrf_score: number | null;
  final_rank: number | null;
  embedding_model: string | null;
  embedding_model_revision: string | null;
}

export interface InternalRetrievalResponseV1 {
  contract_version: 'legal-retrieval/v1';
  dense: RetrievedPassageV1[];
  lexical: RetrievedPassageV1[];
  hybrid: RetrievedPassageV1[];
  timings: {
    query_embedding_ms: number;
    vector_search_ms: number;
    lexical_search_ms: number;
    hybrid_fusion_ms: number;
    total_ms: number;
    eligible_document_count: number;
    retrieved_passage_count: number;
    model_revision: string;
  };
}

export interface ChunkProvenanceV1 {
  chunk_id: string;
  document_id: string;
  source_identifier: string;
  source_sha256: string;
  document_version: string;
  article_reference: string | null;
  page_start: number;
  page_end: number;
  language: (typeof LEGAL_LANGUAGES)[number];
  extraction_method: 'native_text' | 'ocr' | 'manual_transcription' | 'mixed' | 'unknown';
  text_sha256: string;
  chunk_review: ReviewDecisionV1;
}

export interface EmbeddingProvenanceV1 {
  chunk_id: string;
  source_sha256: string;
  document_version: string;
  chunk_sha256: string;
  embedding_model: string;
  model_revision: string;
}

export function isChunkEligibleMetadataV1(
  chunk: ChunkProvenanceV1,
  parent: LegalDocumentMetadataV1,
): boolean {
  const hash = parent.provenance.source_sha256;
  return isRagEligibleMetadataV1(parent) &&
    !!hash &&
    /^[0-9a-f]{64}$/.test(chunk.source_sha256) &&
    chunk.source_identifier === parent.provenance.source_identifier &&
    chunk.source_sha256 === hash &&
    chunk.document_version === parent.provenance.document_version &&
    chunk.chunk_review.status === 'approved' &&
    !!chunk.chunk_review.reviewer_id &&
    !!chunk.chunk_review.reviewed_at &&
    chunk.chunk_review.evidence.some((item) => item.subject_sha256 === hash);
}

export function isEmbeddingCurrentMetadataV1(
  embedding: EmbeddingProvenanceV1,
  chunk: ChunkProvenanceV1,
  parent: LegalDocumentMetadataV1,
): boolean {
  return isChunkEligibleMetadataV1(chunk, parent) &&
    embedding.chunk_id === chunk.chunk_id &&
    embedding.source_sha256 === chunk.source_sha256 &&
    embedding.source_sha256 === parent.provenance.source_sha256 &&
    embedding.document_version === chunk.document_version &&
    embedding.document_version === parent.provenance.document_version &&
    embedding.chunk_sha256 === chunk.text_sha256 &&
    /^[0-9a-f]{64}$/.test(embedding.source_sha256) &&
    /^[0-9a-f]{64}$/.test(embedding.chunk_sha256) &&
    embedding.embedding_model.length > 0 &&
    embedding.model_revision.length > 0;
}

const passageKeys = [
  'chunk_id', 'document_id', 'document_title', 'document_type', 'article_reference', 'page_number', 'language',
  'content', 'source_hash', 'document_version', 'legal_status', 'vector_rank', 'lexical_rank', 'rrf_score',
  'final_rank', 'embedding_model', 'embedding_model_revision',
];
const timingKeys = [
  'query_embedding_ms', 'vector_search_ms', 'lexical_search_ms', 'hybrid_fusion_ms', 'total_ms',
  'eligible_document_count', 'retrieved_passage_count', 'model_revision',
];

/** Strictly validates FastAPI output before NestJS performs citation/source validation. */
export function validateInternalRetrievalResponseV1(value: unknown): InternalRetrievalResponseV1 {
  const response = recordWithKeys(value, ['contract_version', 'dense', 'lexical', 'hybrid', 'timings']);
  if (response.contract_version !== 'legal-retrieval/v1') throw new TypeError('Unsupported retrieval contract version');
  for (const ranking of ['dense', 'lexical', 'hybrid'] as const) {
    if (!Array.isArray(response[ranking])) throw new TypeError(`${ranking} must be an array`);
    for (const passage of response[ranking]) {
      const row = recordWithKeys(passage, passageKeys);
      for (const key of ['chunk_id', 'document_id', 'document_title', 'content'] as const) {
        if (typeof row[key] !== 'string' || row[key].length === 0) throw new TypeError(`${key} must be non-empty text`);
      }
      const textFields = ['document_type', 'article_reference', 'language', 'source_hash', 'document_version', 'legal_status', 'embedding_model', 'embedding_model_revision'];
      for (const key of textFields) {
        if (row[key] !== null && typeof row[key] !== 'string') throw new TypeError(`${key} must be text or null`);
      }
      const integerFields = ['page_number', 'vector_rank', 'lexical_rank', 'final_rank'];
      for (const key of integerFields) {
        if (row[key] !== null && (!Number.isInteger(row[key]) || Number(row[key]) < 1)) throw new TypeError(`${key} must be a positive integer or null`);
      }
      if (row.rrf_score !== null && (typeof row.rrf_score !== 'number' || !Number.isFinite(row.rrf_score) || row.rrf_score < 0)) {
        throw new TypeError('rrf_score must be finite, non-negative, or null');
      }
    }
  }
  const timings = recordWithKeys(response.timings, timingKeys);
  for (const key of timingKeys) {
    if (key === 'model_revision') {
      if (typeof timings[key] !== 'string') throw new TypeError('model_revision must be text');
    } else if (typeof timings[key] !== 'number' || !Number.isFinite(timings[key]) || timings[key] < 0 ||
      (['eligible_document_count', 'retrieved_passage_count'].includes(key) && !Number.isInteger(timings[key]))) {
      throw new TypeError(`${key} must be a finite non-negative number`);
    }
  }
  return value as InternalRetrievalResponseV1;
}

function recordWithKeys(value: unknown, expectedKeys: string[]): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new TypeError('Expected an object');
  const record = value as Record<string, unknown>;
  const actual = Object.keys(record).sort();
  const expected = [...expectedKeys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new TypeError('Unexpected or missing retrieval contract fields');
  }
  return record;
}

