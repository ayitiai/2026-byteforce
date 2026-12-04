import { ServiceUnavailableException } from '@nestjs/common';
import { OpenAISpeechClient, truncateForSpeech } from './openai-speech.client';

const options = { apiKey: 'sk-test', enabled: true, ttsModel: 'gpt-4o-mini-tts', ttsVoice: 'coral', sttModel: 'gpt-4o-mini-transcribe', timeoutMs: 5_000 };
const failure = (status: number, error: object = {}) => ({ ok: false, status, headers: new Headers(), json: async () => ({ error }) });

describe('OpenAI speech client (French voice conversation)', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  it('reads the validated answer without citation markers, key only in the header, cached', async () => {
    const wav = Buffer.from('RIFFaudio');
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, headers: new Headers(), arrayBuffer: async () => wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.length) });
    const client = new OpenAISpeechClient(options);
    await expect(client.speak('**Article 135** : il faut 35 ans [1].')).resolves.toEqual(wav);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/audio/speech');
    expect(init.headers).toMatchObject({ authorization: 'Bearer sk-test' });
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: 'gpt-4o-mini-tts', voice: 'coral', input: 'Article 135 : il faut 35 ans .', response_format: 'wav' });
    expect(init.body).not.toContain('sk-test');
    await client.speak('**Article 135** : il faut 35 ans [1].');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('transcribes French audio as multipart with the language set', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, headers: new Headers(), json: async () => ({ text: ' Quel âge pour être président ? ' }) });
    const result = await new OpenAISpeechClient(options).transcribe(Buffer.from('audio'), 'audio/webm;codecs=opus');
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/audio/transcriptions');
    const form = init.body as FormData;
    expect([form.get('model'), form.get('language')]).toEqual(['gpt-4o-mini-transcribe', 'fr']);
    expect((form.get('file') as File).name).toBe('question.webm');
    expect(result).toMatchObject({ text: 'Quel âge pour être président ?', language: 'fr', model: 'gpt-4o-mini-transcribe' });
  });

  it('maps an exhausted credit, a rate limit and a bad key to safe errors', async () => {
    const client = new OpenAISpeechClient(options);
    global.fetch = jest.fn().mockResolvedValue(failure(429, { code: 'insufficient_quota' }));
    await expect(client.speak('Un.')).rejects.toMatchObject({ response: { code: 'voice_credit_exhausted' } });
    global.fetch = jest.fn().mockResolvedValue(failure(429, { code: 'rate_limit_exceeded' }));
    await expect(client.speak('Deux.')).rejects.toMatchObject({ status: 429 });
    global.fetch = jest.fn().mockResolvedValue(failure(401));
    await expect(client.speak('Trois.')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('is disabled without a key or when switched off', async () => {
    expect(new OpenAISpeechClient({ ...options, apiKey: undefined }).configured).toBe(false);
    expect(new OpenAISpeechClient({ ...options, enabled: false }).configured).toBe(false);
    global.fetch = jest.fn();
    await expect(new OpenAISpeechClient({ ...options, enabled: false }).speak('Bonjour.')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('keeps whole sentences under the provider limit', () => {
    const text = 'Une phrase complète. '.repeat(300);
    const cut = truncateForSpeech(text);
    expect(cut.length).toBeLessThanOrEqual(4000);
    expect(cut.endsWith('.')).toBe(true);
  });
});
