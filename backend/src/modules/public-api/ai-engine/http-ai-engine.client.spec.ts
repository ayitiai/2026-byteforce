import { BadGatewayException, BadRequestException, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { HttpAIEngineClient } from './http-ai-engine.client';

describe('HttpAIEngineClient', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  it('sends chat requests to the private endpoint with service auth and a correlation id', async () => {
    const response = { status: 200, ok: true, json: async () => ({ status: 'partial' }) } as Response;
    global.fetch = jest.fn().mockResolvedValue(response);
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');

    await expect(client.answer({ question: 'Question', jurisdictions: ['HT'], language: 'fr' }))
      .resolves.toEqual({ status: 'partial' });
    const [url, options] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://ai.internal/internal/v1/answers');
    expect(options.headers).toMatchObject({ authorization: 'Bearer service-secret', 'content-type': 'application/json' });
    expect(options.redirect).toBe('manual');
    expect((options.headers as Record<string, string>)['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
    expect(JSON.parse(options.body as string)).toEqual({ question: 'Question', jurisdictions: ['HT'], language: 'fr' });
  });

  it('adds the Haitian jurisdiction to analysis and explanation requests', async () => {
    global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({}) });
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
    await client.analyze({ query: 'facts' });
    await client.explain({ text: 'legal text' });
    const calls = (global.fetch as jest.Mock).mock.calls as Array<[string, RequestInit]>;
    expect(JSON.parse(calls[0][1].body as string)).toEqual({ query: 'facts', jurisdiction: 'HT' });
    expect(JSON.parse(calls[1][1].body as string)).toEqual({ text: 'legal text', jurisdiction: 'HT' });
  });

  it('maps upstream outages and malformed output to safe public errors', async () => {
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
    global.fetch = jest.fn().mockResolvedValue({ status: 503, ok: false });
    await expect(client.answer({ question: 'Q', jurisdictions: ['HT'], language: 'fr' }))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
    global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: async () => { throw new Error('bad json'); } });
    await expect(client.answer({ question: 'Q', jurisdictions: ['HT'], language: 'fr' }))
      .rejects.toBeInstanceOf(BadGatewayException);
  });

  it('does not retry and maps network errors to unavailable without exposing details', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('private network detail'));
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
    await expect(client.answer({ question: 'Q', jurisdictions: ['HT'], language: 'fr' }))
      .rejects.toMatchObject({ response: expect.objectContaining({ code: 'ai_engine_unavailable' }) });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('aborts an upstream request when its configured timeout expires', async () => {
    global.fetch = jest.fn((_url: string, options: RequestInit) => new Promise((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(new Error('synthetic timeout')), { once: true });
    })) as jest.Mock;
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret', 5);
    await expect(client.answer({ question: 'Q', jurisdictions: ['HT'], language: 'fr' }))
      .rejects.toMatchObject({ response: expect.objectContaining({ code: 'ai_engine_unavailable' }) });
  });

  it('does not follow redirects from authenticated upstream requests', async () => {
    global.fetch = jest.fn().mockResolvedValue({ status: 302, ok: false, headers: new Headers({ location: 'https://attacker.test' }) });
    const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
    await expect(client.answer({ question: 'Q', jurisdictions: ['HT'], language: 'fr' })).rejects.toBeInstanceOf(BadGatewayException);
    expect((global.fetch as jest.Mock).mock.calls[0][1].redirect).toBe('manual');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  describe('answerStream', () => {
    const body = (chunks: string[]) => new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });
    const collect = async (client: HttpAIEngineClient) => {
      const events = [];
      for await (const event of client.answerStream({ question: 'Q', jurisdictions: ['HT'], language: 'fr' }, new AbortController().signal)) {
        events.push(event);
      }
      return events;
    };

    it('parses SSE events split across network chunks and keeps the service token', async () => {
      global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, body: body([
        'event: start\ndata: {"request_id"', ':"r1"}\n\n: keep-alive\n\nevent: tok',
        'en\ndata: {"text":"Le Président"}\n\nevent: complete\ndata: {"status":"success"}\n\n',
        'event: debug\ndata: {"secret":1}\n\n',
      ]) });
      const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
      expect(await collect(client)).toEqual([
        { event: 'start', data: { request_id: 'r1' } },
        { event: 'heartbeat', data: {} },
        { event: 'token', data: { text: 'Le Président' } },
        { event: 'complete', data: { status: 'success' } },
      ]);
      const [url, options] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://ai.internal/internal/v1/answers/stream');
      expect(options.headers).toMatchObject({ authorization: 'Bearer service-secret', accept: 'text/event-stream' });
    });

    it('maps a refused or unreachable engine to an exception before any event', async () => {
      const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
      global.fetch = jest.fn().mockResolvedValue({ status: 503, ok: false, body: null });
      await expect(collect(client)).rejects.toBeInstanceOf(ServiceUnavailableException);
      global.fetch = jest.fn().mockResolvedValue({ status: 401, ok: false, body: null });
      await expect(collect(client)).rejects.toBeInstanceOf(BadGatewayException);
      global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(collect(client)).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('adminRag', () => {
    it('calls only the fixed admin paths with service auth', async () => {
      global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ top_k: 3 }) });
      const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
      await expect(client.adminRag('PATCH', 'settings', { top_k: 3 })).resolves.toEqual({ top_k: 3 });
      const [url, options] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://ai.internal/internal/v1/admin/rag/settings');
      expect(options.method).toBe('PATCH');
      expect(options.redirect).toBe('manual');
      expect(options.headers).toMatchObject({ authorization: 'Bearer service-secret' });
      await expect(client.adminRag('GET', '../answers' as never)).rejects.toBeInstanceOf(BadRequestException);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('translates engine validation and conflict codes into French client errors', async () => {
      const client = new HttpAIEngineClient('https://ai.internal', 'service-secret');
      global.fetch = jest.fn().mockResolvedValue({ status: 422, ok: false, json: async () => ({ detail: { code: 'llm_model_not_installed' } }) });
      await expect(client.adminRag('PATCH', 'settings', { llm_model: 'x' })).rejects.toMatchObject({
        response: { message: 'Ce modèle n’est pas installé sur le moteur IA.' },
      });
      global.fetch = jest.fn().mockResolvedValue({ status: 409, ok: false, json: async () => ({ detail: { code: 'evaluation_already_running' } }) });
      await expect(client.adminRag('POST', 'evaluations', {})).rejects.toBeInstanceOf(ConflictException);
      global.fetch = jest.fn().mockResolvedValue({ status: 503, ok: false, json: async () => ({}) });
      await expect(client.adminRag('GET', 'models')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});
