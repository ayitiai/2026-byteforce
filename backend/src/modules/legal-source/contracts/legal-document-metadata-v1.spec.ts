import {
  InternalRetrievalRequestV1,
  InternalRetrievalResponseV1,
  isRagEligibleMetadataV1,
  LegalDocumentMetadataV1,
  validateInternalRetrievalResponseV1,
} from './legal-document-metadata-v1';

const hash = 'a'.repeat(64);
const evidence = { kind: 'review_report', reference: 'synthetic://fixture', subject_sha256: hash };
const approved = {
  status: 'approved' as const,
  reviewer_id: 'synthetic-reviewer',
  reviewed_at: '2026-11-30T12:00:00Z',
  evidence: [evidence],
  rejection_reason: null,
};

const metadata: LegalDocumentMetadataV1 = {
  schema_version: 'legal-document-metadata/v1',
  provenance: {
    source_identifier: 'synthetic-v1', official_source_url: null, issuing_institution: 'Synthetic fixture authority',
    document_title: '[SYNTHETIC TEST FIXTURE]', original_filename: 'synthetic.pdf', source_sha256: hash,
    acquisition_date: '2026-11-01', verification_status: 'verified', verification_evidence: [evidence],
    verification_reviewer_id: 'synthetic-reviewer', verification_reviewed_at: '2026-11-30T12:00:00Z',
    document_version: 'v1',
  },
  applicability: {
    jurisdiction: 'HT', document_type: 'law', publication_date: '2026-10-01', effective_date: '2026-10-01',
    repeal_date: null, legal_status: 'in_force', review: approved, amendment_relationships: [],
    supersession_relationships: [], consolidation_status: 'separate_act',
  },
  extraction: {
    extraction_status: 'completed', ocr_status: 'not_required',
    ocr_review: { status: 'pending', reviewer_id: null, reviewed_at: null, evidence: [], rejection_reason: null },
    extraction_review: approved, language: 'fr', language_detail: null, page_count: 3,
    segmentation_status: 'completed', chunk_review: approved,
  },
  eligibility: {
    rag_eligible: true, decision: 'eligible', reviewer_id: 'synthetic-reviewer',
    decided_at: '2026-11-30T12:00:00Z', evidence: [evidence], rejection_reason: null,
  },
};

const passage = {
  chunk_id: '11111111-1111-4111-8111-111111111111', document_id: '22222222-2222-4222-8222-222222222222',
  document_title: '[SYNTHETIC TEST FIXTURE]', document_type: 'law', article_reference: 'Article 1',
  page_number: 1, language: 'fr', content: 'synthetic text', source_hash: hash, document_version: 'v1',
  legal_status: 'in_force', vector_rank: 1, lexical_rank: 1, rrf_score: 0.032, final_rank: 1,
  embedding_model: 'intfloat/multilingual-e5-small', embedding_model_revision: 'fd1525a9fd15316a2d503bf26ab031a61d056e98',
};

const response: InternalRetrievalResponseV1 = {
  contract_version: 'legal-retrieval/v1', dense: [passage], lexical: [passage], hybrid: [passage],
  timings: {
    query_embedding_ms: 1, vector_search_ms: 2, lexical_search_ms: 3, hybrid_fusion_ms: 0.1,
    total_ms: 6, eligible_document_count: 1, retrieved_passage_count: 1,
    model_revision: 'fd1525a9fd15316a2d503bf26ab031a61d056e98',
  },
};

describe('legal metadata and FastAPI retrieval v1 contracts', () => {
  it('requires complete, hash-bound human decisions before RAG eligibility', () => {
    expect(isRagEligibleMetadataV1(metadata)).toBe(true);
    const pending = structuredClone(metadata);
    pending.applicability.review = {
      status: 'pending', reviewer_id: null, reviewed_at: null, evidence: [], rejection_reason: null,
    };
    expect(isRagEligibleMetadataV1(pending)).toBe(false);
  });

  it('uses the same explicit retrieval request version and values as FastAPI', () => {
    const request: InternalRetrievalRequestV1 = {
      contract_version: 'legal-retrieval/v1', query: 'Article 1', jurisdictions: ['HT'],
      document_types: ['law'], language: 'fr', as_of: '2026-11-30', top_k: 5,
    };
    expect(request.contract_version).toBe('legal-retrieval/v1');
  });

  it('accepts exact FastAPI output and rejects missing or extra fields', () => {
    expect(validateInternalRetrievalResponseV1(response)).toEqual(response);
    expect(() => validateInternalRetrievalResponseV1({ ...response, unexpected: true })).toThrow(TypeError);
    expect(() => validateInternalRetrievalResponseV1({ ...response, contract_version: 'v0' })).toThrow(TypeError);
    expect(() => validateInternalRetrievalResponseV1({ ...response, hybrid: [{ ...passage, chunk_id: '' }] })).toThrow(TypeError);
    expect(() => validateInternalRetrievalResponseV1({ ...response, timings: { ...response.timings, total_ms: Number.NaN } })).toThrow(TypeError);
  });

  it('allows a well-formed empty retrieval result without implying corpus readiness', () => {
    const empty: InternalRetrievalResponseV1 = {
      ...response,
      dense: [], lexical: [], hybrid: [],
      timings: { ...response.timings, eligible_document_count: 0, retrieved_passage_count: 0 },
    };
    expect(validateInternalRetrievalResponseV1(empty)).toEqual(empty);
  });
});

