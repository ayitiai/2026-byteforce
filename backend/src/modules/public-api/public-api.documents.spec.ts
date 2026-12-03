import { BadRequestException, INestApplication, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../../common/guard/auth.guard';
import { HttpAIEngineClient } from './ai-engine/http-ai-engine.client';
import { PublicApiController } from './public-api.controller';
import { PUBLIC_API_STREAMING, PublicApiService } from './public-api.service';

const ABSTENTION = { status: 'partial', code: 'insufficient_evidence', answer: 'Aucune disposition.', jurisdictions: ['HT'], limitations: [], citations: [] };

describe('POST /api/v1/documents/analyze', () => {
  let app: INestApplication;
  const engine = { answer: jest.fn(), analyze: jest.fn(), explain: jest.fn(), analyzeDocument: jest.fn() };

  beforeAll(async () => {
    const service = new PublicApiService({} as never, {} as never, {} as never, engine as never, true);
    const module = await Test.createTestingModule({
      controllers: [PublicApiController],
      providers: [
        { provide: PublicApiService, useValue: service },
        { provide: PUBLIC_API_STREAMING, useValue: { enabled: false, timeoutMs: 1_000 } },
        { provide: AuthService, useValue: { validateToken: jest.fn(async (token: string) => {
          if (token !== 'user-token') throw new Error('invalid');
          return { id: 'u1', app_metadata: {} };
        }) } },
        AuthGuard,
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    engine.analyzeDocument.mockReset();
    engine.analyzeDocument.mockResolvedValue(ABSTENTION);
  });

  const post = () => request(app.getHttpServer()).post('/api/v1/documents/analyze');

  it('rejects unauthenticated uploads before reading the file', async () => {
    await post().attach('file', Buffer.from('Contrat'), 'contrat.txt').expect(401);
    expect(engine.analyzeDocument).not.toHaveBeenCalled();
  });

  it('forwards the document in memory, without the user file name, and returns the validated result', async () => {
    const response = await post().set('Authorization', 'Bearer user-token')
      .field('question', 'Ce bail est-il conforme ?').field('language', 'fr')
      .attach('file', Buffer.from('Contrat de bail'), 'Bail-Jean-Dupont-confidentiel.txt').expect(200);
    expect(response.body).toMatchObject({ code: 'insufficient_evidence', citations: [] });
    expect(engine.analyzeDocument).toHaveBeenCalledWith({
      question: 'Ce bail est-il conforme ?',
      language: 'fr',
      filename: 'document.txt',
      content_base64: Buffer.from('Contrat de bail').toString('base64'),
    });
  });

  it('refuses missing files, unsupported formats, oversized files and unknown fields', async () => {
    await post().set('Authorization', 'Bearer user-token').field('question', 'Q').expect(400);
    await post().set('Authorization', 'Bearer user-token').attach('file', Buffer.from('x'), 'photo.png').expect(415);
    await post().set('Authorization', 'Bearer user-token').attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), 'gros.pdf').expect(413);
    await post().set('Authorization', 'Bearer user-token').field('engine', 'pretrained').attach('file', Buffer.from('x'), 'a.txt').expect(400);
    expect(engine.analyzeDocument).not.toHaveBeenCalled();
  });

  it('never accepts an ungrounded analysis presented as an answer', async () => {
    engine.analyzeDocument.mockResolvedValue({ status: 'success', answer: 'Réponse sans source.', jurisdictions: ['HT'], limitations: [], citations: [] });
    await post().set('Authorization', 'Bearer user-token').attach('file', Buffer.from('x'), 'a.md').expect(500);
  });
});

describe('HttpAIEngineClient.analyzeDocument', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });
  const body = { question: '', language: 'fr' as const, filename: 'document.pdf', content_base64: 'JVBERi0=' };

  it('posts to the private route with the service token', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ABSTENTION });
    await new HttpAIEngineClient('https://ai.internal', 'service-secret').analyzeDocument(body);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://ai.internal/internal/v1/documents/analyze');
    expect(init.headers).toMatchObject({ authorization: 'Bearer service-secret' });
  });

  it('translates document errors into French messages, and outages into 503', async () => {
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 422, json: async () => ({ detail: { code: 'too_many_pages' } }) });
    const error = await client.analyzeDocument(body).catch((e: BadRequestException) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({ code: 'too_many_pages', message: expect.stringContaining('50 pages') });
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });
    await expect(client.analyzeDocument(body)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
