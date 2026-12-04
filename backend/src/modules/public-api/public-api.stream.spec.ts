import { EventEmitter } from 'node:events';
import { INestApplication, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../../common/guard/auth.guard';
import { PublicApiController } from './public-api.controller';
import { PUBLIC_API_STREAMING, PublicApiService } from './public-api.service';

const QUESTION = { question: 'Qui choisit le Premier ministre ?', jurisdictions: ['HT'], language: 'fr' };

async function app(options: { enabled: boolean }, publicApi: object): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [PublicApiController],
    providers: [
      { provide: PublicApiService, useValue: publicApi },
      { provide: PUBLIC_API_STREAMING, useValue: { enabled: options.enabled, timeoutMs: 5_000 } },
      { provide: AuthService, useValue: { validateToken: jest.fn(async (token: string) => {
        if (token !== 'user-token') throw new Error('invalid');
        return { id: 'user-1', app_metadata: {} };
      }) } },
      AuthGuard,
    ],
  }).compile();
  const nest = module.createNestApplication();
  nest.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await nest.init();
  return nest;
}

describe('POST /api/v1/answers/stream', () => {
  const events = [
    { event: 'start', data: { request_id: 'r1' } },
    { event: 'heartbeat', data: {} },
    { event: 'token', data: { text: 'Le Président ' } },
    { event: 'complete', data: { status: 'success', answer: 'Le Président choisit [1].', citations: [] } },
  ];
  const publicApi = { answer: jest.fn(), answerStream: jest.fn(async function* () { yield* events; }) };
  let enabled: INestApplication;
  let disabled: INestApplication;

  beforeAll(async () => {
    enabled = await app({ enabled: true }, publicApi);
    disabled = await app({ enabled: false }, publicApi);
  });
  afterAll(async () => {
    await enabled.close();
    await disabled.close();
  });
  beforeEach(() => jest.clearAllMocks());

  it('rejects unauthenticated requests before streaming anything', async () => {
    await request(enabled.getHttpServer()).post('/api/v1/answers/stream').send(QUESTION).expect(401);
    await request(enabled.getHttpServer()).post('/api/v1/answers/stream').set('Authorization', 'Bearer forged').send(QUESTION).expect(401);
    expect(publicApi.answerStream).not.toHaveBeenCalled();
  });

  it('is unavailable (404) when AI_STREAMING_ENABLED is off, so clients use /answers', async () => {
    const response = await request(disabled.getHttpServer()).post('/api/v1/answers/stream')
      .set('Authorization', 'Bearer user-token').send(QUESTION).expect(404);
    expect(response.body.code ?? response.body.message?.code).toBeDefined();
    expect(publicApi.answerStream).not.toHaveBeenCalled();
  });

  it('validates the body like /answers', async () => {
    await request(enabled.getHttpServer()).post('/api/v1/answers/stream')
      .set('Authorization', 'Bearer user-token').send({ ...QUESTION, unexpected: true }).expect(400);
  });

  it('streams SSE events with anti-buffering headers', async () => {
    const response = await request(enabled.getHttpServer()).post('/api/v1/answers/stream')
      .set('Authorization', 'Bearer user-token').send(QUESTION).expect(200);
    expect(response.headers['content-type']).toContain('text/event-stream');
    expect(response.headers['cache-control']).toContain('no-cache');
    expect(response.headers['x-accel-buffering']).toBe('no');
    expect(response.text).toBe(
      'event: start\ndata: {"request_id":"r1"}\n\n'
      + ': keep-alive\n\n'
      + 'event: token\ndata: {"text":"Le Président "}\n\n'
      + 'event: complete\ndata: {"status":"success","answer":"Le Président choisit [1].","citations":[]}\n\n',
    );
  });

  it('reports a failure after the stream started as a safe error event', async () => {
    publicApi.answerStream.mockImplementationOnce(async function* () {
      yield { event: 'token', data: { text: 'Début' } };
      throw new ServiceUnavailableException({ code: 'ai_engine_unavailable', message: 'Le moteur IA est momentanément indisponible.' });
    });
    const response = await request(enabled.getHttpServer()).post('/api/v1/answers/stream')
      .set('Authorization', 'Bearer user-token').send(QUESTION).expect(200);
    expect(response.text).toContain('event: error\ndata: {"code":"ai_engine_unavailable"');
    expect(response.text).not.toContain('event: complete');
  });

  it('aborts the engine request when the client disconnects', async () => {
    let seen: AbortSignal | undefined;
    const service = { answerStream: jest.fn(async function* (_req: unknown, signal: AbortSignal) {
      seen = signal;
      yield { event: 'start', data: { request_id: 'r' } };
      await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }));
    }) };
    const controller = new PublicApiController(service as never, { enabled: true, timeoutMs: 5_000 });
    const res = Object.assign(new EventEmitter(), {
      status: jest.fn().mockReturnThis(), set: jest.fn().mockReturnThis(), flushHeaders: jest.fn(),
      write: jest.fn(), end: jest.fn(), writableEnded: false, destroyed: false,
    });
    const done = controller.answersStream(QUESTION as never, { user: { id: 'u1' } } as never, res as never);
    await new Promise((resolve) => setImmediate(resolve));
    expect(seen?.aborted).toBe(false);
    res.emit('close');
    await done;
    expect(seen?.aborted).toBe(true);
  });

  it('keeps the classic /answers route working', async () => {
    publicApi.answer.mockResolvedValueOnce({ status: 'success', answer: 'ok', citations: [] });
    await request(enabled.getHttpServer()).post('/api/v1/answers')
      .set('Authorization', 'Bearer user-token').send(QUESTION).expect(200, { status: 'success', answer: 'ok', citations: [] });
  });
});
