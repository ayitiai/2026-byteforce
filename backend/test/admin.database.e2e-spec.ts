import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/modules/auth/auth.service';

describe('Admin HTTP authorization and PostgreSQL persistence (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const targetUserId = randomUUID();
  const caseId = randomUUID();
  const firstAnalysisId = randomUUID();
  const secondAnalysisId = randomUUID();
  const sourceId = randomUUID();
  const pendingSourceId = randomUUID();
  const actorId = randomUUID();
  const targetEmail = `phase86-${randomUUID()}@test.local`;
  const identities: Record<string, object> = {
    'admin-aal2': {
      id: actorId,
      app_metadata: { role: 'admin', permissions: ['users:read', 'datasets:read', 'legal:read', 'dashboard:read', 'security:read'] },
      aal: 'aal2',
    },
    'admin-aal1': {
      id: actorId,
      app_metadata: { role: 'admin', permissions: ['users:read', 'datasets:read', 'legal:read', 'dashboard:read', 'security:read'] },
      aal: 'aal1',
    },
    member: {
      id: randomUUID(),
      app_metadata: { role: 'member', permissions: ['users:read'] },
      aal: 'aal2',
    },
    'admin-no-permission': {
      id: actorId,
      app_metadata: { role: 'admin', permissions: [] },
      aal: 'aal2',
    },
  };
  const authService = {
    validateToken: jest.fn(async (token: string) => {
      const identity = identities[token];
      if (!identity) throw new Error('Invalid test token');
      return identity;
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthService)
      .useValue(authService)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    dataSource = app.get(DataSource);
    await dataSource.query(
      `INSERT INTO "user" ("id", "first-name", "lastName", "email", "password", "UserRole")
       VALUES ($1, 'Test', 'Administrator Target', $2, 'fixture-only', 'member')`,
      [targetUserId, targetEmail],
    );
    await dataSource.query(
      `INSERT INTO public.legal_source
        ("id", "title", "sourceType", "domain", "jurisdiction", "language", "verificationStatus")
       VALUES ($1, '[TEST FIXTURE] Admin E2E source', 'law', 'civil_law', 'HT', 'fr', 'validated')`,
      [sourceId],
    );
    await dataSource.query(
      `INSERT INTO public.legal_source
        ("id", "title", "sourceType", "domain", "jurisdiction", "language", "verificationStatus")
       VALUES ($1, '[TEST FIXTURE] Pending review', 'law', 'civil_law', 'HT', 'fr', 'pending')`,
      [pendingSourceId],
    );
    await dataSource.query(`UPDATE public."user" SET "lastActive" = NOW() WHERE id = $1`, [targetUserId]);
    await dataSource.query(
      `INSERT INTO public.legal_case (id, "user-id", title, description, language)
       VALUES ($1, $2, '[TEST FIXTURE] Analytics case', 'Fixture only.', 'fr')`,
      [caseId, targetUserId],
    );
    await dataSource.query(
      `INSERT INTO public.legal_analysis
        (id, "proprietaireId", "legalCaseId", modele, version_prompt, version_corpus,
         "debut_traitement", "fin_traitement", resultat, sources, disclaimer, "idempotencyKey")
       VALUES
        ($1, $3, $4, 'test-model', 'test-v1', 'test-corpus', NOW() - INTERVAL '2 seconds', NOW() - INTERVAL '750 milliseconds',
         'Fixture result', $5::jsonb, 'Test only', 'admin-e2e-1'),
        ($2, $3, $4, 'test-model', 'test-v1', 'test-corpus', NULL, NULL,
         'Fixture result', '[]'::jsonb, 'Test only', 'admin-e2e-2')`,
      [firstAnalysisId, secondAnalysisId, targetUserId, caseId,
        JSON.stringify([{ titre: '[TEST FIXTURE] Admin E2E source', reference: 'art. test' }])],
    );
  }, 120_000);

  it('rejects unauthenticated, invalid, standard-role and permissionless requests', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/users').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer invalid').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer member').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer admin-no-permission').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer admin-aal1').expect(403);
  });

  it('reads real PostgreSQL user rows with AAL2 and persists the audit record', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    expect(response.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: targetUserId, email: targetEmail, role: 'member' }),
    ]));
    const detail = await request(app.getHttpServer()).get(`/api/v1/admin/users/${targetUserId}`)
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    expect(detail.body).toMatchObject({ id: targetUserId, email: targetEmail, role: 'member' });

    const independentConnection = new Client({
      connectionString: process.env.TEST_DATABASE_URL,
      ssl: false,
    });
    await independentConnection.connect();
    try {
      const persisted = await independentConnection.query(
        `SELECT email FROM public."user" WHERE id = $1`, [targetUserId],
      );
      const audit = await independentConnection.query(
        `SELECT count(*)::int AS count FROM public.admin_audit_log WHERE "actorId" = $1 AND action = 'users.list'`,
        [actorId],
      );
      expect(persisted.rows[0]?.email).toBe(targetEmail);
      expect(audit.rows[0].count).toBeGreaterThan(0);
    } finally {
      await independentConnection.end();
    }
  });

  it('allows AAL1 only on authorized low-risk reads and has no role mutation route', async () => {
    const corpora = await request(app.getHttpServer()).get('/api/v1/admin/corpora')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    expect(corpora.body.items).toEqual(expect.any(Array));
    const sources = await request(app.getHttpServer()).get('/api/v1/admin/legal-sources')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    expect(sources.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: sourceId, title: '[TEST FIXTURE] Admin E2E source', verification: 'verified' }),
    ]));
    await request(app.getHttpServer()).patch(`/api/v1/admin/users/${targetUserId}/role`)
      .set('Authorization', 'Bearer admin-aal2').send({ role: 'admin' }).expect(404);
  });

  it('returns dashboard metrics and analytics calculated from real PostgreSQL fixtures', async () => {
    const overview = await request(app.getHttpServer()).get('/api/v1/admin/metrics/overview')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    expect(overview.body).toMatchObject({
      activeUsers: 1,
      questions: 2,
      citationRate: 50,
      pendingReviews: 1,
    });
    expect(overview.body.questionsPerDay.reduce((sum: number, row: { value: number }) => sum + row.value, 0)).toBe(2);

    const analytics = await request(app.getHttpServer()).get('/api/v1/admin/metrics/analytics')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    expect(analytics.body.latencyPerDay).toEqual(expect.arrayContaining([
      expect.objectContaining({ value: 1250 }),
    ]));
    expect(analytics.body.questionsByLanguage).toEqual(expect.arrayContaining([
      expect.objectContaining({ label: 'fr', value: 2 }),
    ]));
    expect(analytics.body.questionsByDocument).toEqual(expect.arrayContaining([
      expect.objectContaining({ label: '[TEST FIXTURE] Admin E2E source', value: 1 }),
    ]));
  });

  it('reads persisted activity and audit entries, enforces security permission and AAL2', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/activity?page=1&pageSize=10')
      .set('Authorization', 'Bearer admin-aal1').expect(200)
      .expect((response) => expect(response.body.items).toEqual(expect.arrayContaining([
        expect.objectContaining({ actor: actorId, action: 'users.list' }),
      ])));
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs')
      .set('Authorization', 'Bearer admin-aal1').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs?page=1&pageSize=10')
      .set('Authorization', 'Bearer admin-aal2').expect(200)
      .expect((response) => expect(response.body.items).toEqual(expect.arrayContaining([
        expect.objectContaining({ actor: actorId, action: 'users.list', resourceType: 'users' }),
      ])));
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs')
      .set('Authorization', 'Bearer member').expect(403);

    const persisted = await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM public.admin_audit_log
       WHERE "actorId" = $1 AND action IN ('activity.list', 'audit-logs.list')`,
      [actorId],
    );
    expect(persisted[0].count).toBeGreaterThanOrEqual(2);
  });

  it('filters users by persisted status and rejects values from other resources', async () => {
    const active = await request(app.getHttpServer()).get('/api/v1/admin/users?status=active')
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    expect(active.body.items).toEqual(expect.arrayContaining([expect.objectContaining({ id: targetUserId, status: 'active' })]));
    await dataSource.query(`UPDATE public."user" SET status = 'suspended' WHERE id = $1`, [targetUserId]);
    const suspended = await request(app.getHttpServer()).get('/api/v1/admin/users?status=suspended')
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    expect(suspended.body.items).toEqual(expect.arrayContaining([expect.objectContaining({ id: targetUserId, status: 'suspended' })]));
    const activeAfterUpdate = await request(app.getHttpServer()).get('/api/v1/admin/users?status=active')
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    expect(activeAfterUpdate.body.items).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: targetUserId })]));
    await request(app.getHttpServer()).get('/api/v1/admin/users?status=approved')
      .set('Authorization', 'Bearer admin-aal2').expect(400);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query('DELETE FROM public.admin_audit_log WHERE "actorId" = $1', [actorId]);
      await dataSource.query('DELETE FROM public.legal_case WHERE id = $1', [caseId]);
      await dataSource.query('DELETE FROM public.legal_source WHERE id = $1', [sourceId]);
      await dataSource.query('DELETE FROM public.legal_source WHERE id = $1', [pendingSourceId]);
      await dataSource.query('DELETE FROM public."user" WHERE id = $1', [targetUserId]);
      await app.close();
    }
  }, 120_000);
});
