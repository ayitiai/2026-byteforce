import { CanActivate, ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception-filter';
import { AuthGuard } from '../src/common/guard/auth.guard';

// This suite verifies database-backed HTTP behavior, not real Supabase Auth.
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    context.switchToHttp().getRequest().user = { id: randomUUID(), roles: [], permissions: [], aal: 'aal1' };
    return true;
  }
}

describe('Public legal API against PostgreSQL (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const sourceIds: string[] = [];
  const articleIds: Record<string, string> = {};
  const SEARCH_TEXT = 'phase3 legal corpus search token';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue(new TestAuthGuard())
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
    dataSource = app.get(DataSource);

    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const fixtures = [
      { label: 'verified-current', verification: 'validated', inForce: true, effectiveFrom: null, repealedAt: null },
      { label: 'pending', verification: 'pending', inForce: true, effectiveFrom: null, repealedAt: null },
      { label: 'future', verification: 'validated', inForce: true, effectiveFrom: tomorrow, repealedAt: null },
      { label: 'expired', verification: 'validated', inForce: true, effectiveFrom: null, repealedAt: yesterday },
      { label: 'repealed', verification: 'validated', inForce: false, effectiveFrom: null, repealedAt: null },
      { label: 'rejected', verification: 'rejected', inForce: true, effectiveFrom: null, repealedAt: null },
    ];

    for (const fixture of fixtures) {
      const sourceId = randomUUID();
      sourceIds.push(sourceId);
      await dataSource.query(
        `INSERT INTO "legal_source" ("id", "title", "sourceType", "domain", "jurisdiction", "language", "version", "inForce", "effectiveFrom", "repealedAt", "verificationStatus")
         VALUES ($1, $2, 'law', 'civil_law', 'HT', 'fr', 'phase3-test', $3, $4, $5, $6)`,
        [sourceId, `[TEST FIXTURE] ${fixture.label}`, fixture.inForce, fixture.effectiveFrom, fixture.repealedAt, fixture.verification],
      );
      const [article] = await dataSource.query(
        `INSERT INTO "legal_source_chunk" ("source-id", "reference", "content", "chunkIndex", "language")
         VALUES ($1, $2, $3, 0, 'fr') RETURNING "id"`,
        [sourceId, `phase3-${fixture.label}`, `${SEARCH_TEXT} ${fixture.label}`],
      );
      articleIds[fixture.label] = article.id as string;
    }
  }, 120_000);

  it('returns only a verified source that is currently applicable from real SQL search', async () => {
    const result = await request(app.getHttpServer())
      .post('/api/v1/search').send({ query: SEARCH_TEXT }).expect(200);
    expect(result.body).toHaveLength(1);
    expect(result.body[0]).toMatchObject({
      id: articleIds['verified-current'],
      document_title: '[TEST FIXTURE] verified-current',
    });
    expect(await request(app.getHttpServer()).post('/api/v1/search').send({ query: 'phase3 phrase with no matches' }).expect(200).then((response) => response.body)).toEqual([]);
  });

  it('returns a verified article, hides ineligible articles and validates IDs', async () => {
    await request(app.getHttpServer()).get(`/api/v1/articles/${articleIds['verified-current']}`).expect(200);
    for (const label of ['pending', 'future', 'expired', 'repealed', 'rejected']) {
      await request(app.getHttpServer()).get(`/api/v1/articles/${articleIds[label]}`).expect(404);
    }
    await request(app.getHttpServer()).get('/api/v1/articles/not-a-uuid').expect(400);
    await request(app.getHttpServer()).get(`/api/v1/articles/${randomUUID()}`).expect(404);
  });

  it('returns structured 503 for every route that requires the unavailable AI Engine', async () => {
    const answer = { question: 'What does this law say?', jurisdictions: ['HT'], language: 'fr' };
    const testAuth = { Authorization: 'Bearer test-only-mocked-auth' };
    const analyze = await request(app.getHttpServer()).post('/api/v1/analyze').set(testAuth).send({ query: 'A valid legal question for this test.' }).expect(503);
    const explain = await request(app.getHttpServer()).post('/api/v1/explain').set(testAuth).send({ text: 'Test legal text.' }).expect(503);
    const answers = await request(app.getHttpServer()).post('/api/v1/answers').set(testAuth).send(answer).expect(503);
    for (const response of [analyze, explain, answers]) {
      expect(response.body).toMatchObject({ statusCode: 503, code: 'ai_engine_unavailable' });
    }
  });

  afterAll(async () => {
    if (dataSource?.isInitialized && sourceIds.length) {
      await dataSource.query('DELETE FROM "legal_source" WHERE "id" = ANY($1::uuid[])', [sourceIds]);
    }
    await app?.close();
  }, 120_000);
});
