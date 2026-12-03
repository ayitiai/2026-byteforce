import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../../common/guard/auth.guard';
import { MfaGuard } from '../../common/guard/mfa.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminRagService } from './admin-rag.service';

const ALL = ['models:read', 'settings:read', 'settings:write', 'rag:run', 'evaluation:run'];

describe('AdminController RAG routes: authentication, authorization and validation', () => {
  let app: INestApplication;
  const rag = {
    listModels: jest.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 0 })),
    getModel: jest.fn(async () => ({ id: 'embedding' })),
    getSettings: jest.fn(async () => ({ topK: 4 })),
    updateSettings: jest.fn(async () => ({ topK: 3 })),
    retrievalTest: jest.fn(async () => ({ passages: [] })),
    listEvaluations: jest.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 1 })),
    startEvaluation: jest.fn(async () => ({ id: 'job', status: 'running' })),
  };
  const identities: Record<string, object> = {
    'admin-aal2': { id: 'admin-1', app_metadata: { role: 'admin', permissions: ALL }, aal: 'aal2' },
    'admin-aal1': { id: 'admin-1', app_metadata: { role: 'admin', permissions: ALL }, aal: 'aal1' },
    'engineer-aal2': { id: 'eng-1', app_metadata: { role: 'ai_engineer', permissions: ALL }, aal: 'aal2' },
    'legal-aal2': { id: 'legal-1', app_metadata: { role: 'legal_expert', permissions: ALL }, aal: 'aal2' },
    'admin-no-permission': { id: 'admin-1', app_metadata: { role: 'admin', permissions: [] }, aal: 'aal2' },
  };
  const authService = {
    validateToken: jest.fn(async (token: string) => {
      const identity = identities[token];
      if (!identity) throw new Error('Invalid token');
      return identity;
    }),
  };
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        { provide: AdminService, useValue: {} },
        { provide: AdminRagService, useValue: rag },
        { provide: AuthService, useValue: authService },
        AuthGuard, RolesGuard, PermissionsGuard, MfaGuard,
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it('requires authentication on every RAG route', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/admin/models').expect(401);
    await request(server).get('/api/v1/admin/settings/ai').expect(401);
    await request(server).patch('/api/v1/admin/settings/ai').send({ topK: 3 }).expect(401);
    await request(server).post('/api/v1/admin/retrieval/test').send({ query: 'abc' }).expect(401);
    await request(server).post('/api/v1/admin/evaluations').send({ name: 'ab', kind: 'retrieval' }).expect(401);
    expect(rag.updateSettings).not.toHaveBeenCalled();
  });

  it('lets an AI engineer read models, test retrieval and start benchmarks with a verified second factor', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/admin/models').set(as('engineer-aal2')).expect(200);
    await request(server).post('/api/v1/admin/retrieval/test').set(as('engineer-aal2'))
      .send({ query: 'Conditions pour être Président', corpus: 'CONSTITUTIONAL_RAG', topK: 4 }).expect(200);
    await request(server).post('/api/v1/admin/evaluations').set(as('engineer-aal2'))
      .send({ name: 'Base', kind: 'answers' }).expect(202);
    expect(rag.startEvaluation).toHaveBeenCalledWith('eng-1', { name: 'Base', kind: 'answers' });
  });

  it('requires a verified second factor to start a benchmark', async () => {
    await request(app.getHttpServer()).post('/api/v1/admin/evaluations').set(as('admin-aal1'))
      .send({ name: 'Base', kind: 'retrieval' }).expect(403);
    expect(rag.startEvaluation).not.toHaveBeenCalled();
  });

  it('reserves settings changes to admins with a verified second factor', async () => {
    const server = app.getHttpServer();
    await request(server).patch('/api/v1/admin/settings/ai').set(as('engineer-aal2')).send({ topK: 3 }).expect(403);
    await request(server).patch('/api/v1/admin/settings/ai').set(as('admin-aal1')).send({ topK: 3 }).expect(403);
    await request(server).patch('/api/v1/admin/settings/ai').set(as('admin-no-permission')).send({ topK: 3 }).expect(403);
    expect(rag.updateSettings).not.toHaveBeenCalled();
    await request(server).patch('/api/v1/admin/settings/ai').set(as('admin-aal2')).send({ topK: 3, temperature: 0.2 }).expect(200);
    expect(rag.updateSettings).toHaveBeenCalledWith('admin-1', { topK: 3, temperature: 0.2 });
  });

  it('keeps legal experts out of model and pipeline operations', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/admin/models').set(as('legal-aal2')).expect(403);
    await request(server).post('/api/v1/admin/retrieval/test').set(as('legal-aal2')).send({ query: 'abc' }).expect(403);
    await request(server).post('/api/v1/admin/evaluations').set(as('legal-aal2')).send({ name: 'ab', kind: 'retrieval' }).expect(403);
  });

  it('rejects invalid or unexpected values before reaching the AI Engine', async () => {
    const server = app.getHttpServer();
    const invalidSettings = [{ topK: 0 }, { temperature: 2 }, { llmModel: 'bad model;rm' }, { abstainWithoutSources: false }, { passageChars: 5000 }];
    for (const body of invalidSettings) {
      await request(server).patch('/api/v1/admin/settings/ai').set(as('admin-aal2')).send(body).expect(400);
    }
    await request(server).post('/api/v1/admin/evaluations').set(as('admin-aal2')).send({ name: 'ab', kind: 'training' }).expect(400);
    await request(server).post('/api/v1/admin/retrieval/test').set(as('admin-aal2')).send({ query: 'abc', corpus: 'OTHER' }).expect(400);
    expect(rag.updateSettings).not.toHaveBeenCalled();
    expect(rag.startEvaluation).not.toHaveBeenCalled();
  });
});
