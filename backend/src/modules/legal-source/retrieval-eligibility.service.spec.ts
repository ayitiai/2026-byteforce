import { createHash } from 'node:crypto';
import {
  ChunkProvenanceV1,
  EmbeddingProvenanceV1,
  InternalRetrievalResponseV1,
  LegalDocumentMetadataV1,
} from './contracts/legal-document-metadata-v1';
import {
  RetrievalEligibilityService,
  RetrievalEligibilitySnapshot,
} from './retrieval-eligibility.service';

const HASH = 'a'.repeat(64);
const TEXT = 'Synthetic fixture passage, not legal content.';
const CHUNK_ID = '11111111-1111-4111-8111-111111111111';
const SOURCE_ID = '22222222-2222-4222-8222-222222222222';
const REVIEWED_AT = '2026-11-30T12:00:00Z';
const evidence = { kind: 'synthetic_test', reference: 'synthetic://fixture', subject_sha256: HASH };
const approved = {
  status: 'approved' as const,
  reviewer_id: 'synthetic-reviewer',
  reviewed_at: REVIEWED_AT,
  evidence: [evidence],
  rejection_reason: null,
};

function metadata(): LegalDocumentMetadataV1 {
  return {
    schema_version: 'legal-document-metadata/v1',
    provenance: {
      source_identifier: 'synthetic-source-v1',
      official_source_url: null,
      issuing_institution: 'Synthetic fixture authority',
      document_title: '[SYNTHETIC TEST FIXTURE]',
      original_filename: 'synthetic-fixture.pdf',
      source_sha256: HASH,
      acquisition_date: '2026-11-01',
      verification_status: 'verified',
      verification_evidence: [evidence],
      verification_reviewer_id: 'synthetic-reviewer',
      verification_reviewed_at: REVIEWED_AT,
      document_version: 'synthetic-v1',
    },
    applicability: {
      jurisdiction: 'HT',
      document_type: 'law',
      publication_date: '2026-10-01',
      effective_date: '2026-10-01',
      repeal_date: null,
      legal_status: 'in_force',
      review: approved,
      amendment_relationships: [],
      supersession_relationships: [],
      consolidation_status: 'separate_act',
    },
    extraction: {
      extraction_status: 'completed',
      ocr_status: 'not_required',
      ocr_review: { status: 'pending', reviewer_id: null, reviewed_at: null, evidence: [], rejection_reason: null },
      extraction_review: approved,
      language: 'fr',
      language_detail: null,
      page_count: 1,
      segmentation_status: 'completed',
      chunk_review: approved,
    },
    eligibility: {
      rag_eligible: true,
      decision: 'eligible',
      reviewer_id: 'synthetic-reviewer',
      decided_at: REVIEWED_AT,
      evidence: [evidence],
      rejection_reason: null,
    },
  };
}

function chunk(): ChunkProvenanceV1 {
  return {
    chunk_id: CHUNK_ID,
    document_id: SOURCE_ID,
    source_identifier: 'synthetic-source-v1',
    source_sha256: HASH,
    document_version: 'synthetic-v1',
    article_reference: 'Article 1',
    page_start: 1,
    page_end: 1,
    language: 'fr',
    extraction_method: 'native_text',
    text_sha256: createHash('sha256').update(TEXT, 'utf8').digest('hex'),
    chunk_review: approved,
  };
}

function embedding(): EmbeddingProvenanceV1 {
  return {
    chunk_id: CHUNK_ID,
    source_sha256: HASH,
    document_version: 'synthetic-v1',
    chunk_sha256: createHash('sha256').update(TEXT, 'utf8').digest('hex'),
    embedding_model: 'synthetic-model',
    model_revision: 'synthetic-revision',
  };
}

function passage() {
  return {
    chunk_id: CHUNK_ID,
    document_id: SOURCE_ID,
    document_title: '[SYNTHETIC TEST FIXTURE]',
    document_type: 'law',
    article_reference: 'Article 1',
    page_number: 1,
    language: 'fr',
    content: TEXT,
    source_hash: HASH,
    document_version: 'synthetic-v1',
    legal_status: 'in_force',
    vector_rank: 1,
    lexical_rank: 1,
    rrf_score: 0.03,
    final_rank: 1,
    embedding_model: 'synthetic-model',
    embedding_model_revision: 'synthetic-revision',
  };
}

function response(): InternalRetrievalResponseV1 {
  const row = passage();
  return {
    contract_version: 'legal-retrieval/v1',
    dense: [row], lexical: [row], hybrid: [row],
    timings: {
      query_embedding_ms: 1, vector_search_ms: 2, lexical_search_ms: 3, hybrid_fusion_ms: 0.1,
      total_ms: 6, eligible_document_count: 1, retrieved_passage_count: 1, model_revision: 'synthetic-revision',
    },
  };
}

function snapshot(overrides: Partial<RetrievalEligibilitySnapshot> = {}): RetrievalEligibilitySnapshot {
  const full = metadata();
  const { eligibility, ...sourceMetadata } = full;
  return {
    sourceId: SOURCE_ID,
    parentExists: true,
    sourceMetadata,
    eligibility,
    chunk: chunk(),
    embedding: embedding(),
    ...overrides,
  };
}

describe('RetrievalEligibilityService (synthetic fixtures only)', () => {
  async function expectRejected(
    record: RetrievalEligibilitySnapshot | null,
    result = response(),
  ): Promise<void> {
    const service = new RetrievalEligibilityService({
      findByChunkIds: async () => record ? [record] : [],
    });
    await expect(service.revalidate(result)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ai_engine_untrusted_retrieval' }),
    });
  }

  it('accepts only a passage whose source, legal decisions, text, version and embedding all match', async () => {
    const service = new RetrievalEligibilityService({ findByChunkIds: async () => [snapshot()] });
    await expect(service.revalidate(response())).resolves.toEqual(response());
  });

  it('rejects a source before its publication/effective dates or before its recorded approvals', async () => {
    const service = new RetrievalEligibilityService({ findByChunkIds: async () => [snapshot()] });
    await expect(service.revalidate(response(), '2026-09-30')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ai_engine_untrusted_retrieval' }),
    });
    await expect(service.revalidate(response(), '2026-11-15')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ai_engine_untrusted_retrieval' }),
    });
  });

  it('rejects a source on or after its repeal date even if an upstream passage says in_force', async () => {
    const full = metadata();
    const { eligibility, ...sourceMetadata } = full;
    sourceMetadata.applicability.repeal_date = '2026-11-30';
    const service = new RetrievalEligibilityService({
      findByChunkIds: async () => [snapshot({ sourceMetadata, eligibility })],
    });
    await expect(service.revalidate(response(), '2026-11-30')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ai_engine_untrusted_retrieval' }),
    });
  });

  it.each([
    ['missing source', () => snapshot({ parentExists: false })],
    ['missing eligibility record', () => snapshot({ eligibility: null })],
    ['invalid source hash', () => {
      const full = metadata();
      const { eligibility, ...sourceMetadata } = full;
      sourceMetadata.provenance.source_sha256 = 'invalid-hash';
      return snapshot({ sourceMetadata, eligibility });
    }],
    ['changed source version', () => snapshot({ chunk: { ...chunk(), document_version: 'synthetic-v2' } })],
    ['repealed source', () => {
      const full = metadata();
      const { eligibility, ...sourceMetadata } = full;
      sourceMetadata.applicability.legal_status = 'repealed';
      return snapshot({ sourceMetadata, eligibility });
    }],
    ['pending legal review', () => {
      const full = metadata();
      const { eligibility, ...sourceMetadata } = full;
      sourceMetadata.applicability.legal_status = 'pending_legal_review';
      sourceMetadata.applicability.review = { status: 'pending', reviewer_id: null, reviewed_at: null, evidence: [], rejection_reason: null };
      return snapshot({ sourceMetadata, eligibility });
    }],
    ['rejected document', () => {
      const full = metadata();
      const { eligibility, ...sourceMetadata } = full;
      sourceMetadata.applicability.legal_status = 'rejected';
      sourceMetadata.applicability.review = { status: 'rejected', reviewer_id: 'synthetic-reviewer', reviewed_at: REVIEWED_AT, evidence: [evidence], rejection_reason: 'synthetic rejection' };
      return snapshot({ sourceMetadata, eligibility });
    }],
    ['unreviewed chunk', () => snapshot({
      chunk: { ...chunk(), chunk_review: { status: 'pending', reviewer_id: null, reviewed_at: null, evidence: [], rejection_reason: null } },
    })],
    ['stale embedding', () => snapshot({ embedding: { ...embedding(), document_version: 'synthetic-v2' } })],
    ['unsupported metadata version', () => {
      const full = metadata();
      const { eligibility, ...sourceMetadata } = full;
      return snapshot({ sourceMetadata: { ...sourceMetadata, schema_version: 'legal-document-metadata/v2' } as typeof sourceMetadata, eligibility });
    }],
    ['unknown chunk ID', () => snapshot()],
    ['chunk whose parent source differs from its metadata', () => snapshot({ sourceId: '33333333-3333-4333-8333-333333333333' })],
  ])('rejects %s', async (_name, makeSnapshot) => {
    const record = makeSnapshot();
    const changedResponse = response();
    if (_name === 'unknown chunk ID') {
      const unknown = { ...passage(), chunk_id: '44444444-4444-4444-8444-444444444444' };
      changedResponse.dense = [unknown];
      changedResponse.lexical = [unknown];
      changedResponse.hybrid = [unknown];
    }
    await expectRejected(record, changedResponse);
  });

  it('rejects a passage with stale text, wrong source version, or mismatched source identity', async () => {
    const staleText = response();
    const changedText = { ...passage(), content: 'different synthetic text' };
    staleText.dense = [changedText]; staleText.lexical = [changedText]; staleText.hybrid = [changedText];
    await expectRejected(snapshot(), staleText);

    const staleVersion = response();
    const changedVersion = { ...passage(), document_version: 'synthetic-v2' };
    staleVersion.dense = [changedVersion]; staleVersion.lexical = [changedVersion]; staleVersion.hybrid = [changedVersion];
    await expectRejected(snapshot(), staleVersion);

    const wrongSource = response();
    const changedSource = { ...passage(), document_id: '33333333-3333-4333-8333-333333333333' };
    wrongSource.dense = [changedSource]; wrongSource.lexical = [changedSource]; wrongSource.hybrid = [changedSource];
    await expectRejected(snapshot(), wrongSource);
  });
});
