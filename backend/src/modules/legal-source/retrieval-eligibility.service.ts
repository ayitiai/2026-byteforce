import { createHash } from 'node:crypto';
import { BadGatewayException } from '@nestjs/common';
import {
  ChunkProvenanceV1,
  EmbeddingProvenanceV1,
  EligibilityDecisionV1,
  InternalRetrievalResponseV1,
  LEGAL_DOCUMENT_TYPES,
  LEGAL_DOCUMENT_METADATA_VERSION,
  LEGAL_LANGUAGES,
  isChunkEligibleMetadataV1,
  isEmbeddingCurrentMetadataV1,
  isRagEligibleMetadataV1,
  LegalDocumentMetadataV1,
  validateInternalRetrievalResponseV1,
} from './contracts/legal-document-metadata-v1';

export type SourceMetadataWithoutEligibility = Omit<LegalDocumentMetadataV1, 'eligibility'>;

/** Data required from the future authoritative, version-aware metadata repository. */
export interface RetrievalEligibilitySnapshot {
  readonly sourceId: string;
  readonly parentExists: boolean;
  readonly sourceMetadata: SourceMetadataWithoutEligibility | null;
  readonly eligibility: EligibilityDecisionV1 | null;
  readonly chunk: ChunkProvenanceV1 | null;
  readonly embedding: EmbeddingProvenanceV1 | null;
}

export interface RetrievalEligibilityLookup {
  findByChunkIds(chunkIds: readonly string[]): Promise<readonly RetrievalEligibilitySnapshot[]>;
}

/**
 * Rejects the whole candidate response if any ranked passage cannot be proven current and eligible.
 * No database adapter is registered until v1 persistence receives its separate schema review.
 */
export class RetrievalEligibilityService {
  constructor(private readonly lookup: RetrievalEligibilityLookup) {}

  async revalidate(
    response: InternalRetrievalResponseV1,
    asOf: string = new Date().toISOString().slice(0, 10),
  ): Promise<InternalRetrievalResponseV1> {
    if (!isIsoDate(asOf)) throw rejectedCandidates();
    try {
      validateInternalRetrievalResponseV1(response);
    } catch {
      throw rejectedCandidates();
    }
    const passages = [...response.dense, ...response.lexical, ...response.hybrid];
    const ids = [...new Set(passages.map((passage) => passage.chunk_id))];
    let snapshots: readonly RetrievalEligibilitySnapshot[];
    try {
      snapshots = await this.lookup.findByChunkIds(ids);
    } catch {
      throw rejectedCandidates();
    }
    const byChunkId = new Map<string, RetrievalEligibilitySnapshot>();
    try {
      for (const snapshot of snapshots) {
        if (!snapshot?.chunk || byChunkId.has(snapshot.chunk.chunk_id)) throw rejectedCandidates();
        byChunkId.set(snapshot.chunk.chunk_id, snapshot);
      }
    } catch {
      throw rejectedCandidates();
    }
    if (byChunkId.size !== ids.length) throw rejectedCandidates();

    for (const passage of passages) {
      const snapshot = byChunkId.get(passage.chunk_id);
      if (!snapshot || !isUsablePassage(passage, snapshot, asOf)) throw rejectedCandidates();
    }
    return response;
  }
}

function isUsablePassage(
  passage: InternalRetrievalResponseV1['hybrid'][number],
  snapshot: RetrievalEligibilitySnapshot,
  asOf: string,
): boolean {
  try {
    if (!snapshot.parentExists || !snapshot.sourceMetadata || !snapshot.eligibility || !snapshot.chunk || !snapshot.embedding) {
      return false;
    }
    const metadata: LegalDocumentMetadataV1 = {
      ...snapshot.sourceMetadata,
      eligibility: snapshot.eligibility,
    };
    const { provenance, applicability, extraction } = metadata;
    const { chunk, embedding } = snapshot;
    if (metadata.schema_version !== LEGAL_DOCUMENT_METADATA_VERSION ||
      !isRagEligibleMetadataV1(metadata) || !isChunkEligibleMetadataV1(chunk, metadata) ||
      !isEmbeddingCurrentMetadataV1(embedding, chunk, metadata)) return false;
    if (applicability.jurisdiction !== 'HT' ||
      !LEGAL_DOCUMENT_TYPES.includes(applicability.document_type) ||
      !LEGAL_LANGUAGES.includes(extraction.language) || extraction.language === 'other' ||
      !provenance.source_identifier.trim() ||
      !isIsoDate(provenance.acquisition_date ?? '') ||
      !isNullableIsoDate(applicability.publication_date) ||
      !isNullableIsoDate(applicability.effective_date) ||
      !isNullableIsoDate(applicability.repeal_date)) return false;
    if (!isUuid(passage.chunk_id) || !isUuid(passage.document_id)) return false;
    if (snapshot.sourceId !== passage.document_id || chunk.chunk_id !== passage.chunk_id || chunk.document_id !== passage.document_id) return false;
    if (passage.source_hash !== provenance.source_sha256 || passage.document_version !== provenance.document_version) return false;
    if (passage.legal_status !== applicability.legal_status || passage.legal_status !== 'in_force') return false;
    if ((applicability.publication_date !== null && applicability.publication_date > asOf) ||
      (applicability.effective_date !== null && applicability.effective_date > asOf) ||
      (applicability.repeal_date !== null && applicability.repeal_date <= asOf)) return false;
    const approvedReviews = [
      applicability.review,
      extraction.extraction_review,
      extraction.chunk_review,
      ...applicability.amendment_relationships.map((item) => item.legal_effect_review),
      ...applicability.supersession_relationships.map((item) => item.legal_effect_review),
      ...(extraction.ocr_status === 'completed' ? [extraction.ocr_review] : []),
    ];
    if (!approvedAtOrBefore(provenance.verification_reviewed_at, asOf) ||
      !approvedAtOrBefore(metadata.eligibility.decided_at, asOf) ||
      approvedReviews.some((review) => !approvedAtOrBefore(review.reviewed_at, asOf)) ||
      !approvedAtOrBefore(chunk.chunk_review.reviewed_at, asOf)) return false;
    if (passage.document_title !== provenance.document_title || passage.document_type !== applicability.document_type) return false;
    if (passage.language !== extraction.language || passage.article_reference !== chunk.article_reference) return false;
    if (passage.page_number !== null &&
      (passage.page_number < chunk.page_start || passage.page_number > chunk.page_end)) return false;
    if (createHash('sha256').update(passage.content, 'utf8').digest('hex') !== chunk.text_sha256) return false;
    return passage.embedding_model === embedding.embedding_model &&
      passage.embedding_model_revision === embedding.model_revision;
  } catch {
    return false;
  }
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isNullableIsoDate(value: string | null): boolean {
  return value === null || isIsoDate(value);
}

function approvedAtOrBefore(timestamp: string | null, asOf: string): boolean {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return false;
  const date = timestamp.slice(0, 10);
  return isIsoDate(date) && date <= asOf;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function rejectedCandidates(): BadGatewayException {
  return new BadGatewayException({
    code: 'ai_engine_untrusted_retrieval',
    message: 'Le moteur de recherche a retourné des passages non vérifiables.',
  });
}
