import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception-filter';
import { LegalSourceChunk } from '../src/modules/legal-source/entities/legal-source-chunk.entity';
import { LegalSource } from '../src/modules/legal-source/entities/legal-source.entity';
import { LegalSourceChunkRepository } from '../src/modules/legal-source/repository/legal-source-chunk.repository';
import { PublicApiController } from '../src/modules/public-api/public-api.controller';
import { PublicApiService } from '../src/modules/public-api/public-api.service';
import { AI_ENGINE_CLIENT } from '../src/modules/public-api/ai-engine/ai-answer.contract';
import { UnavailableAIEngineClient } from '../src/modules/public-api/ai-engine/unavailable-ai-engine.client';
import { AuthGuard } from '../src/common/guard/auth.guard';
import { AuthService } from '../src/modules/auth/auth.service';

describe('Public legal API (mocked HTTP contract)', () => {
  let app: INestApplication<App>;
  const validId = 'd6f6c3c4-2da9-43ba-bbde-4c3dafadd5da';
  const passage = {
    chunkId: validId,
    sourceId: 'c3941d6e-2afe-4e77-97d2-2d2a8248b76d',
    reference: 'article 12',
    content: 'Corpus text',
    chunkIndex: 0,
    rank: 0.75,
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
  const authService = { validateToken: jest.fn().mockResolvedValue({ id: 'user-1', app_metadata: {} }) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicApiController],
      providers: [
        PublicApiService,
        { provide: LegalSourceChunkRepository, useValue: search },
        { provide: getRepositoryToken(LegalSourceChunk), useValue: chunks },
        { provide: getRepositoryToken(LegalSource), useValue: sources },
        { provide: AI_ENGINE_CLIENT, useClass: UnavailableAIEngineClient },
        AuthGuard,
        { provide: AuthService, useValue: authService },
      ],
    }).compile();
    // This suite does not import AppModule, load .env or open PostgreSQL.
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it('returns structured 503 errors for analyze and explain when the engine is absent', async () => {
    await request(app.getHttpServer()).post('/api/v1/analyze').send({ query: 'A sufficiently long legal question.' }).expect(401);
    const analyze = await request(app.getHttpServer())
      .post('/api/v1/analyze').set('Authorization', 'Bearer test-token').send({ query: 'A sufficiently long legal question.' });
    expect(analyze.status).toBe(503);
    expect(analyze.headers['content-type']).toContain('application/json');
    expect(analyze.body).toMatchObject({ statusCode: 503, code: 'ai_engine_unavailable' });

    const explain = await request(app.getHttpServer())
      .post('/api/v1/explain').set('Authorization', 'Bearer test-token').send({ text: 'A legal passage.' });
    expect(explain.status).toBe(503);
    expect(explain.body).toMatchObject({ statusCode: 503, code: 'ai_engine_unavailable' });

    const answer = await request(app.getHttpServer())
      .post('/api/v1/answers')
      .set('Authorization', 'Bearer test-token')
      .send({ question: 'Que dit le code?', jurisdictions: ['HT'], language: 'fr', conversation_id: 'c-1' });
    expect(answer.status).toBe(503);
    expect(answer.body).toMatchObject({ statusCode: 503, code: 'ai_engine_unavailable' });
  });

  it('validates all public request bodies', async () => {
    await request(app.getHttpServer()).post('/api/v1/analyze').set('Authorization', 'Bearer test-token').send({ query: '' }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/search').send({ query: 'x', extra: true }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/explain').set('Authorization', 'Bearer test-token').send({ text: '' }).expect(400);
    await request(app.getHttpServer()).post('/api/v1/answers').set('Authorization', 'Bearer test-token').send({ question: '', jurisdictions: [], language: 'fr', extra: true }).expect(400);
  });

  it('returns a frontend-shaped search array and preserves no-result responses', async () => {
    search.searchPassages.mockResolvedValueOnce([passage]);
    const result = await request(app.getHttpServer()).post('/api/v1/search').send({ query: 'code' }).expect(200);
    expect(result.headers['content-type']).toContain('application/json');
    expect(result.body).toEqual([expect.objectContaining({
      id: validId, document_title: 'Verified code', article_number: 'article 12', content: 'Corpus text',
    })]);

    search.searchPassages.mockResolvedValueOnce([]);
    await request(app.getHttpServer()).post('/api/v1/search').send({ query: 'absent' }).expect(200, []);
  });

  it('returns corpus discovery metadata and applies selected search scope', async () => {
    queryBuilder.getRawMany.mockResolvedValueOnce([
      { source_type: 'code', domain: 'criminal_law', source_count: '2', indexed_chunk_count: '11', last_synced_at: new Date('2026-01-01') },
    ]);
    const discovery = await request(app.getHttpServer()).get('/api/v1/corpora').expect(200);
    expect(discovery.body).toMatchObject({
      globalAvailable: true,
      corpora: [
        { id: 'CONSTITUTIONAL_RAG', status: 'empty', jurisdiction: 'HT' },
        { id: 'PENAL_RAG', status: 'available', source_count: 2, indexed_chunk_count: 11 },
        { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'available' },
      ],
    });

    search.searchPassages.mockResolvedValueOnce([]);
    await request(app.getHttpServer()).post('/api/v1/search')
      .send({ query: 'theft', jurisdiction: 'HT', corpora: ['PENAL_RAG'] }).expect(200);
    expect(search.searchPassages).toHaveBeenCalledWith('theft', {
      limit: 20, jurisdiction: 'HT', corpora: ['PENAL_RAG'],
    });
    await request(app.getHttpServer()).post('/api/v1/search')
      .send({ query: 'theft', corpora: ['ARBITRARY_RAG'] }).expect(400);
  });

  it('returns a verified article, 400 for invalid UUID and 404 for absent/ineligible article', async () => {
    queryBuilder.getOne.mockResolvedValueOnce({
      id: validId, reference: 'article 12', content: 'Corpus text',
      source: { title: 'Verified code', officialUrl: 'https://example.test/code' },
    });
    const article = await request(app.getHttpServer()).get(`/api/v1/articles/${validId}`).expect(200);
    expect(article.body).toMatchObject({ id: validId, document: 'Verified code', content: 'Corpus text' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    await request(app.getHttpServer()).get('/api/v1/articles/not-a-uuid').expect(400);
    queryBuilder.getOne.mockResolvedValueOnce(null);
    await request(app.getHttpServer()).get(`/api/v1/articles/${validId}`).expect(404);
  });

  it('converts repository failures to a generic server error', async () => {
    search.searchPassages.mockRejectedValueOnce(new Error('database detail must not be returned'));
    const result = await request(app.getHttpServer()).post('/api/v1/search').send({ query: 'code' }).expect(500);
    expect(result.body.message).toBe('Internal server error');
    expect(JSON.stringify(result.body)).not.toContain('database detail');
  });
});
