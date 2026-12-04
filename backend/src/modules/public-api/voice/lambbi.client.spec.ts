import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { LambbiClient, speakableText, splitForTts } from './lambbi.client';
import { concatWav } from './wav';

function wav(samples: number[]): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((value, index) => data.writeInt16LE(value, index * 2));
  const fmt = Buffer.alloc(16);
  fmt.writeUInt16LE(1, 0); // PCM
  fmt.writeUInt16LE(1, 2); // mono
  fmt.writeUInt32LE(24000, 4);
  fmt.writeUInt32LE(48000, 8);
  fmt.writeUInt16LE(2, 12);
  fmt.writeUInt16LE(16, 14);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  fmt.copy(header, 20);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const options = { apiKey: 'lb_test_key', baseUrl: 'https://www.lambbi.xyz', ttsModel: 'v3', ttsVoice: 'female1', asrEnabled: true, timeoutMs: 5_000 };
const audioResponse = (buffer: Buffer) => ({ ok: true, status: 200, headers: new Headers(), arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length) });
const status = (code: number, headers: Record<string, string> = {}) => ({ ok: false, status: code, headers: new Headers(headers), json: async () => ({}) });

describe('Lambbi voice client', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  it('joins WAV segments into one valid file', () => {
    const joined = concatWav([wav([1, 2]), wav([3])]);
    expect(joined.toString('ascii', 0, 4)).toBe('RIFF');
    expect(joined.readUInt32LE(40)).toBe(6);
    expect([joined.readInt16LE(44), joined.readInt16LE(46), joined.readInt16LE(48)]).toEqual([1, 2, 3]);
  });

  it('splits long text at sentence ends, never above 1,200 characters', () => {
    const sentence = 'Atik sa a di yon bagay enpòtan. ';
    const pieces = splitForTts(sentence.repeat(80));
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.every((piece) => piece.text.length <= 1200 && piece.text.endsWith('.'))).toBe(true);
    const long = splitForTts('mo '.repeat(700));
    expect(long.slice(0, -1).every((piece) => piece.continues)).toBe(true);
  });

  it('does not read citation markers or Markdown', () => {
    expect(speakableText('**Atik 135** di [1, 2] ke… [3]')).toBe('Atik 135 di ke…');
  });

  it('sends the key only in the Authorization header, caches the audio, and joins long answers', async () => {
    global.fetch = jest.fn().mockResolvedValue(audioResponse(wav([7])));
    const client = new LambbiClient(options);
    const text = 'Yon fraz. '.repeat(200);
    const audio = await client.speak(text);
    const calls = (global.fetch as jest.Mock).mock.calls as Array<[string, RequestInit]>;
    expect(calls.length).toBeGreaterThan(1);
    expect(calls[0][0]).toBe('https://www.lambbi.xyz/api/tts');
    expect(calls[0][1].headers).toMatchObject({ authorization: 'Bearer lb_test_key' });
    const body = JSON.parse(calls[0][1].body as string);
    expect(body).toMatchObject({ voice: 'female1', model: 'v3' });
    expect(JSON.stringify(body)).not.toContain('lb_test_key');
    expect(audio.readUInt32LE(40)).toBe(calls.length * 2);
    await client.speak(text);
    expect((global.fetch as jest.Mock).mock.calls.length).toBe(calls.length);
  });

  it('transcribes Creole without the correct or translate options', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, headers: new Headers(), json: async () => ({ text: 'Ki laj pou vin prezidan ?', seconds: 3.2, ms: 1500 }) });
    const result = await new LambbiClient(options).transcribe(Buffer.from('audio'), 'audio/webm');
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://www.lambbi.xyz/api/asr?lang=ht&punctuate=1');
    expect(url).not.toMatch(/correct|translate/);
    expect(init.headers).toMatchObject({ 'content-type': 'audio/webm' });
    expect(result).toEqual({ text: 'Ki laj pou vin prezidan ?', language: 'ht', duration_seconds: 3.2, processing_seconds: 1.5, model: 'lambbi-asr' });
  });

  it('maps provider errors to safe responses and retries once on a cold start', async () => {
    const client = new LambbiClient(options);
    global.fetch = jest.fn().mockResolvedValueOnce(status(504)).mockResolvedValueOnce(audioResponse(wav([1])));
    await expect(client.speak('Bonjou.')).resolves.toBeInstanceOf(Buffer);
    expect(global.fetch).toHaveBeenCalledTimes(2);

    global.fetch = jest.fn().mockResolvedValue(status(402));
    await expect(client.speak('Lòt tèks.')).rejects.toMatchObject({ response: { code: 'voice_credit_exhausted' } });
    global.fetch = jest.fn().mockResolvedValue(status(401));
    await expect(client.speak('Twazyèm.')).rejects.toBeInstanceOf(ServiceUnavailableException);
    global.fetch = jest.fn().mockResolvedValue(status(429, { 'retry-after': '30' }));
    const limited = await client.speak('Katriyèm.').catch((error: HttpException) => error);
    expect(limited).toBeInstanceOf(HttpException);
    expect((limited as HttpException).getStatus()).toBe(429);
  });

  it('does not retry after its own timeout (a cold start already takes about a minute)', async () => {
    global.fetch = jest.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })) as never;
    const client = new LambbiClient({ ...options, timeoutMs: 20 });
    await expect(client.speak('Bonjou.')).rejects.toMatchObject({ response: { code: 'voice_timeout' } });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('is disabled without a key and refuses non-https endpoints', async () => {
    const disabled = new LambbiClient({ ...options, apiKey: undefined });
    expect(disabled.configured).toBe(false);
    await expect(disabled.speak('Bonjou.')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(() => new LambbiClient({ ...options, baseUrl: 'http://www.lambbi.xyz' })).toThrow('https');
  });

  it('refuses audio above the provider body limit before calling it', async () => {
    global.fetch = jest.fn();
    await expect(new LambbiClient(options).transcribe(Buffer.alloc(4_600_000), 'audio/wav')).rejects.toMatchObject({ status: 413 });
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
