import { INestApplication, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../../common/guard/auth.guard';
import { PublicApiController } from './public-api.controller';
import { PUBLIC_API_STREAMING, PublicApiService } from './public-api.service';

const whisperResult = { text: 'kesyon', language: 'ht', duration_seconds: 2, processing_seconds: 3, model: 'faster-whisper-small' };
const lambbiResult = { text: 'Ki laj pou vin prezidan ?', language: 'ht', duration_seconds: 2, processing_seconds: 1, model: 'lambbi-asr' };

function service({ demo = true, lambbi, openai }: { demo?: boolean; lambbi?: object; openai?: object }) {
  const engine = { answer: jest.fn(), analyze: jest.fn(), explain: jest.fn(), transcribe: jest.fn().mockResolvedValue(whisperResult) };
  const api = new PublicApiService({} as never, {} as never, {} as never, engine as never, demo, lambbi as never, openai as never);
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

  it('reads Creole with Lambbi and French with OpenAI, only when configured', async () => {
    const lambbi = { configured: true, speak: jest.fn().mockResolvedValue(Buffer.from('RIFF')) };
    const openai = { configured: true, speak: jest.fn().mockResolvedValue(Buffer.from('RIFFfr')) };
    await expect(service({ lambbi, openai }).api.speak('Repons', 'ht')).resolves.toEqual(Buffer.from('RIFF'));
    await expect(service({ lambbi, openai }).api.speak('Réponse', 'fr')).resolves.toEqual(Buffer.from('RIFFfr'));
    await expect(service({ lambbi }).api.speak('Réponse', 'fr')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service({ lambbi, openai }).api.speak('Answer', 'en')).rejects.toMatchObject({ status: 400 });
    await expect(service({ lambbi: { configured: false } }).api.speak('Repons', 'ht')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('PublicApiService — spoken version by Claude', () => {
  const openai = () => ({ configured: true, speak: jest.fn().mockResolvedValue(Buffer.from('RIFFfr')) });
  const lambbi = () => ({ configured: true, speak: jest.fn().mockResolvedValue(Buffer.from('RIFF')) });
  const build = (claude: object, voices: { lambbi?: object; openai?: object }) =>
    new PublicApiService({} as never, {} as never, {} as never, {} as never, true, voices.lambbi as never, voices.openai as never, claude as never);

  it('reads the spoken version Claude prepared, in the voice language', async () => {
    const claude = { enabled: jest.fn(() => true), spoken: jest.fn().mockResolvedValue('Fò w gen 35 an.') };
    const voice = lambbi();
    await build(claude, { lambbi: voice }).speak('Il faut 35 ans [1].', 'ht');
    expect(claude.spoken).toHaveBeenCalledWith('Il faut 35 ans [1].', 'ht');
    expect(voice.speak).toHaveBeenCalledWith('Fò w gen 35 an.');
  });

  it('reads the original text when Claude fails or the voice feature is off', async () => {
    const failing = { enabled: jest.fn(() => true), spoken: jest.fn().mockResolvedValue(null) };
    const voice = openai();
    await build(failing, { openai: voice }).speak('Il faut 35 ans [1].', 'fr');
    expect(voice.speak).toHaveBeenCalledWith('Il faut 35 ans [1].');
    const off = { enabled: jest.fn(() => false), spoken: jest.fn() };
    await build(off, { openai: openai() }).speak('Réponse', 'fr');
    expect(off.spoken).not.toHaveBeenCalled();
  });
});

describe('PublicApiService — voice conversation', () => {
  const audio = Buffer.from('audio');
  const openaiResult = { text: 'Quel âge pour être président ?', language: 'fr', duration_seconds: 0, processing_seconds: 1, model: 'gpt-4o-mini-transcribe' };

  it('uses OpenAI for French only in the conversation; dictation keeps local Whisper', async () => {
    const openai = { configured: true, transcribe: jest.fn().mockResolvedValue(openaiResult) };
    const { api, engine } = service({ openai });
    await expect(api.transcribe(audio, 'audio/webm', 'fr', 'conversation')).resolves.toEqual(openaiResult);
    await expect(api.transcribe(audio, 'audio/webm', 'fr')).resolves.toEqual(whisperResult);
    expect(openai.transcribe).toHaveBeenCalledTimes(1);
    expect(engine.transcribe).toHaveBeenCalledTimes(1);
  });

  it('falls back to local Whisper when OpenAI fails (no credit)', async () => {
    const openai = { configured: true, transcribe: jest.fn().mockRejectedValue(new ServiceUnavailableException({ code: 'voice_credit_exhausted' })) };
    await expect(service({ openai }).api.transcribe(audio, 'audio/webm', 'fr', 'conversation')).resolves.toEqual(whisperResult);
    await expect(service({ demo: false, openai }).api.transcribe(audio, 'audio/webm', 'fr', 'conversation'))
      .rejects.toMatchObject({ response: { code: 'voice_credit_exhausted' } });
  });

  it('describes the pipeline session with the available providers', () => {
    const lambbi = { configured: true, asrEnabled: true };
    const openai = { configured: true };
    expect(service({ lambbi, openai }).api.voiceSession('fr')).toEqual({ provider: 'juripredict-pipeline', language: 'fr', stt: 'openai', tts: 'openai', max_turn_seconds: 60 });
    expect(service({ lambbi, openai }).api.voiceSession('ht')).toMatchObject({ stt: 'lambbi', tts: 'lambbi' });
    expect(service({}).api.voiceSession('fr')).toMatchObject({ stt: 'whisper', tts: 'browser' });
    expect(() => service({ demo: false }).api.voiceSession('fr')).toThrow(ServiceUnavailableException);
    expect(() => service({}).api.voiceSession('en')).toThrow('language must be fr or ht');
  });
});

describe('POST /api/v1/voice/speak', () => {
  let app: INestApplication;
  const publicApi = {
    speak: jest.fn().mockResolvedValue(Buffer.from('RIFFwav')),
    voiceSession: jest.fn().mockReturnValue({ provider: 'juripredict-pipeline', language: 'fr', stt: 'openai', tts: 'openai', max_turn_seconds: 60 }),
  };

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
    await request(app.getHttpServer()).post('/api/v1/voice/session').send({ language: 'fr' }).expect(401);
    await request(app.getHttpServer()).post('/api/v1/voice/session').set('Authorization', 'Bearer user-token')
      .send({ language: 'de' }).expect(400);
    expect(publicApi.speak).not.toHaveBeenCalled();
  });

  it('returns WAV audio that is never cached by the browser', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/voice/speak').set('Authorization', 'Bearer user-token')
      .send({ text: 'Bonjou', language: 'ht' }).expect(200);
    expect(response.headers['content-type']).toBe('audio/wav');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(publicApi.speak).toHaveBeenCalledWith('Bonjou', 'ht');
  });

  it('opens a voice session with the chat preferences', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/voice/session').set('Authorization', 'Bearer user-token')
      .send({ language: 'fr', conversation_id: null, jurisdictions: ['HT'], engine: 'rag', preferences: { style: 'simple' } }).expect(200);
    expect(response.body.provider).toBe('juripredict-pipeline');
    expect(publicApi.voiceSession).toHaveBeenCalledWith('fr');
  });
});
