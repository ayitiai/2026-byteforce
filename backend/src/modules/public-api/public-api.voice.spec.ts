import { INestApplication, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../../common/guard/auth.guard';
import { PublicApiController } from './public-api.controller';
import { PUBLIC_API_STREAMING, PublicApiService } from './public-api.service';

const whisperResult = { text: 'kesyon', language: 'ht', duration_seconds: 2, processing_seconds: 3, model: 'faster-whisper-small' };
const lambbiResult = { text: 'Ki laj pou vin prezidan ?', language: 'ht', duration_seconds: 2, processing_seconds: 1, model: 'lambbi-asr' };

function service({ demo = true, lambbi }: { demo?: boolean; lambbi?: object }) {
  const engine = { answer: jest.fn(), analyze: jest.fn(), explain: jest.fn(), transcribe: jest.fn().mockResolvedValue(whisperResult) };
  const api = new PublicApiService({} as never, {} as never, {} as never, engine as never, demo, lambbi as never);
  return { api, engine };
}

describe('PublicApiService — Haitian Creole voice (Lambbi)', () => {
  const audio = Buffer.from('audio');

  it('transcribes Creole with Lambbi and French with local Whisper', async () => {
    const lambbi = { asrEnabled: true, transcribe: jest.fn().mockResolvedValue(lambbiResult) };
    const { api, engine } = service({ lambbi });
    await expect(api.transcribe(audio, 'audio/webm', 'ht')).resolves.toEqual(lambbiResult);
    await expect(api.transcribe(audio, 'audio/webm', 'fr')).resolves.toEqual(whisperResult);
    expect(lambbi.transcribe).toHaveBeenCalledTimes(1);
    expect(engine.transcribe).toHaveBeenCalledWith(audio, 'audio/webm', 'fr');
  });

  it('falls back to local Whisper when Lambbi fails, and reports the error without Whisper', async () => {
    const failing = { asrEnabled: true, transcribe: jest.fn().mockRejectedValue(new ServiceUnavailableException({ code: 'voice_credit_exhausted' })) };
    const withWhisper = service({ lambbi: failing });
    await expect(withWhisper.api.transcribe(audio, 'audio/webm', 'ht')).resolves.toEqual(whisperResult);
    const withoutWhisper = service({ demo: false, lambbi: failing });
    await expect(withoutWhisper.api.transcribe(audio, 'audio/webm', 'ht')).rejects.toMatchObject({ response: { code: 'voice_credit_exhausted' } });
  });

  it('works outside demo mode for Creole when Lambbi is configured, still validating the audio', async () => {
    const lambbi = { asrEnabled: true, transcribe: jest.fn().mockResolvedValue(lambbiResult) };
    const { api } = service({ demo: false, lambbi });
    await expect(api.transcribe(audio, 'audio/webm', 'ht')).resolves.toEqual(lambbiResult);
    await expect(api.transcribe(audio, 'video/mp4', 'ht')).rejects.toMatchObject({ status: 415 });
    await expect(api.transcribe(audio, 'audio/webm', 'fr')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('reads aloud only Creole answers, and only when the voice is configured', async () => {
    const lambbi = { configured: true, speak: jest.fn().mockResolvedValue(Buffer.from('RIFF')) };
    await expect(service({ lambbi }).api.speak('Repons', 'ht')).resolves.toEqual(Buffer.from('RIFF'));
    await expect(service({ lambbi }).api.speak('Réponse', 'fr')).rejects.toMatchObject({ status: 400 });
    await expect(service({ lambbi: { configured: false } }).api.speak('Repons', 'ht')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('POST /api/v1/voice/speak', () => {
  let app: INestApplication;
  const publicApi = { speak: jest.fn().mockResolvedValue(Buffer.from('RIFFwav')) };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PublicApiController],
      providers: [
        { provide: PublicApiService, useValue: publicApi },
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

  it('requires authentication and validates the body', async () => {
    await request(app.getHttpServer()).post('/api/v1/voice/speak').send({ text: 'Bonjou', language: 'ht' }).expect(401);
    await request(app.getHttpServer()).post('/api/v1/voice/speak').set('Authorization', 'Bearer user-token')
      .send({ text: 'Bonjou', language: 'en' }).expect(400);
    expect(publicApi.speak).not.toHaveBeenCalled();
  });

  it('returns WAV audio that is never cached by the browser', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/voice/speak').set('Authorization', 'Bearer user-token')
      .send({ text: 'Bonjou', language: 'ht' }).expect(200);
    expect(response.headers['content-type']).toBe('audio/wav');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(publicApi.speak).toHaveBeenCalledWith('Bonjou', 'ht');
  });
});
