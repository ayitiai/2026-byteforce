import { InternalServerErrorException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PublicApiService } from './public-api.service';
import { UnavailableAIEngineClient } from './ai-engine/unavailable-ai-engine.client';

describe('PublicApiService', () => {
  const passage = {
    chunkId: 'd6f6c3c4-2da9-43ba-bbde-4c3dafadd5da',
    sourceId: 'c3941d6e-2afe-4e77-97d2-2d2a8248b76d',
    reference: 'article 12',
    content: 'Corpus text',
    chunkIndex: 0,
    rank: 0.8,
    source: {
      title: 'Verified code', sourceType: 'code', domain: 'civil_law',
      jurisdiction: 'HT', language: 'fr', version: '1', inForce: true,
      officialUrl: 'https://example.test/code',
    },
  };
  const search = { searchPassages: jest.fn() };
  const queryBuilder = {
    leftJoin: jest.fn().mockReturnThis(),
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
    getMany: jest.fn(),
    getRawMany: jest.fn(),
  };
  const chunks = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const sources = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const service = new PublicApiService(search as never, chunks as never, sources as never, new UnavailableAIEngineClient());

  beforeEach(() => jest.clearAllMocks());

  it('discovers only verified and effective corpora using stored chunk counts', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      { source_type: 'constitution', domain: 'other', source_count: '12', indexed_chunk_count: '20', last_synced_at: new Date('2026-01-01') },
      { source_type: 'code', domain: 'criminal_law', source_count: '8', indexed_chunk_count: '15', last_synced_at: new Date('2026-02-01') },
      { source_type: 'law', domain: 'civil_law', source_count: '3', indexed_chunk_count: '5', last_synced_at: new Date('2026-03-01') },
    ]);
    await expect(service.listCorpora()).resolves.toMatchObject({
      globalAvailable: true,
      corpora: [
        { id: 'CONSTITUTIONAL_RAG', status: 'available', source_count: 12, indexed_chunk_count: 20 },
        { id: 'PENAL_RAG', status: 'available', source_count: 8, indexed_chunk_count: 15 },
        { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'available' },
      ],
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)');
  });

  it('marks empty corpora as empty and disables global search', async () => {
    queryBuilder.getRawMany.mockResolvedValue([]);
    await expect(service.listCorpora()).resolves.toMatchObject({
      globalAvailable: false,
      corpora: [{ status: 'empty' }, { status: 'empty' }, { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'empty' }],
    });
  });

  it('maps search passages to the frontend article shape without claiming verification', async () => {
    search.searchPassages.mockResolvedValue([passage]);
    await expect(service.search('question')).resolves.toEqual([{
      id: passage.chunkId,
      document_title: 'Verified code',
      document: 'Verified code',
      document_type: 'code',
      jurisdiction: 'HT',
      version: '1',
      publication_date: null,
      effective_date: null,
      verification_status: 'unverified',
      verified: false,
      article_number: 'article 12',
      title: 'article 12',
      chapter: null,
      content: 'Corpus text',
      file_url: 'https://example.test/code',
    }]);
    expect(search.searchPassages).toHaveBeenCalledWith('question', { limit: 20, jurisdiction: 'HT', corpora: undefined });
  });

  it('preserves an empty search result', async () => {
    search.searchPassages.mockResolvedValue([]);
    await expect(service.search('nothing')).resolves.toEqual([]);
  });

  it('returns only current verified article rows and maps the response', async () => {
    queryBuilder.getOne.mockResolvedValue({
      id: passage.chunkId,
      reference: passage.reference,
      content: passage.content,
      source: { title: 'Verified code', officialUrl: passage.source.officialUrl },
    });
    await expect(service.getArticle(passage.chunkId)).resolves.toMatchObject({
      id: passage.chunkId, document_title: 'Verified code', content: 'Corpus text',
      verified: false, verification_status: 'unverified',
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.inForce = true');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.publishedAt IS NULL OR source.publishedAt <= CURRENT_DATE)');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.effectiveFrom IS NULL OR source.effectiveFrom <= CURRENT_DATE)');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)');
  });

  it('returns 404 for a missing or ineligible article', async () => {
    queryBuilder.getOne.mockResolvedValue(null);
    await expect(service.getArticle(passage.chunkId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not fabricate legal analysis, explanations or answers without an AI engine', async () => {
    await expect(service.analyze({ query: 'legal facts with enough detail' })).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.explain({ text: 'legal text' })).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('replaces AI citation metadata with the stored source passage', async () => {
    const aiEngine = {
      answer: jest.fn().mockResolvedValue({
        status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [],
        citations: [{ source_id: passage.chunkId, document: 'invented title', article: 'invented article' }],
      }),
      analyze: jest.fn(), explain: jest.fn(),
    };
    queryBuilder.getMany.mockResolvedValue([{
      id: passage.chunkId,
      sourceId: passage.sourceId,
      reference: passage.reference,
      content: passage.content,
      createdAt: new Date('2026-02-01T00:00:00Z'),
      source: { title: 'Verified code', sourceType: 'code', jurisdiction: 'HT', version: '1', officialUrl: 'https://example.test/code', verificationStatus: 'validated', publishedAt: null, effectiveFrom: null },
    }]);
    const connectedService = new PublicApiService(search as never, chunks as never, sources as never, aiEngine as never);

    const response = await connectedService.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' });
    expect(response.citations[0]).toMatchObject({
      document: 'Verified code', article: passage.reference, source_id: passage.chunkId,
      excerpt: passage.content, verified: false, verification_status: 'unverified',
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)');
  });

  describe('D-03: no public verification claim without a traceable review decision', () => {
    // The frontend treats a citation as verified when `verified === true` OR
    // `verification_status === 'verified'` (frontend/src/lib/citations.js).
    const claimsVerification = (value: { verified?: unknown; verification_status?: unknown }) =>
      value.verified === true || value.verification_status === 'verified' || value.verification_status === 'validated';

    it('never claims verification in search results, even for legacy "validated" sources', async () => {
      search.searchPassages.mockResolvedValue([passage, { ...passage, chunkId: 'a1b2c3d4-0000-4000-8000-000000000001' }]);
      const results = await service.search('question');
      expect(results).toHaveLength(2);
      expect(results.some(claimsVerification)).toBe(false);
    });

    it('never claims verification for a single article, whatever the legacy flag says', async () => {
      queryBuilder.getOne.mockResolvedValue({
        id: passage.chunkId, reference: passage.reference, content: passage.content,
        source: { title: 'Verified code', officialUrl: null, verificationStatus: 'validated' },
      });
      const article = await service.getArticle(passage.chunkId);
      expect(claimsVerification(article)).toBe(false);
    });

    it('overrides a verification claim supplied by the AI engine in a citation', async () => {
      const aiEngine = {
        answer: jest.fn().mockResolvedValue({
          status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [],
          citations: [{ source_id: passage.chunkId, verified: true, verification_status: 'verified' }],
        }),
        analyze: jest.fn(), explain: jest.fn(),
      };
      queryBuilder.getMany.mockResolvedValue([{
        id: passage.chunkId, sourceId: passage.sourceId, reference: passage.reference, content: passage.content,
        createdAt: new Date('2026-02-01T00:00:00Z'),
        source: { title: 'Verified code', sourceType: 'code', jurisdiction: 'HT', version: '1', officialUrl: null, verificationStatus: 'validated', publishedAt: null, effectiveFrom: null },
      }]);
      const connectedService = new PublicApiService(search as never, chunks as never, sources as never, aiEngine as never);
      const response = await connectedService.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' });
      expect(response.citations.some(claimsVerification)).toBe(false);
    });
  });

  it('rejects AI legal answers with ungrounded or unknown citation ids', async () => {
    const aiEngine = {
      answer: jest.fn().mockResolvedValue({
        status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [],
        citations: [{ source_id: 'not-a-uuid', document: 'unknown' }],
      }),
      analyze: jest.fn(), explain: jest.fn(),
    };
    const connectedService = new PublicApiService(search as never, chunks as never, sources as never, aiEngine as never);
    await expect(connectedService.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' }))
      .rejects.toBeInstanceOf(InternalServerErrorException);
    expect(queryBuilder.getMany).not.toHaveBeenCalled();
  });
});
