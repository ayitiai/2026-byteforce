import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { InternalRetrievalClient } from './internal-retrieval.client';

const passage = {
  chunk_id: '11111111-1111-4111-8111-111111111111',
  document_id: '22222222-2222-4222-8222-222222222222',
  document_title: '[SYNTHETIC TEST FIXTURE]',
  document_type: 'law',
  article_reference: 'Article 1',
  page_number: 1,
  language: 'fr',
  content: 'Synthetic fixture passage, not legal content.',
  source_hash: 'a'.repeat(64),
  document_version: 'synthetic-v1',
  legal_status: 'in_force',
  vector_rank: 1,
  lexical_rank: 1,
  rrf_score: 0.03,
  final_rank: 1,
  embedding_model: 'synthetic-model',
  embedding_model_revision: 'synthetic-revision',
};

const result = {
  contract_version: 'legal-retrieval/v1',
  dense: [passage],
  lexical: [passage],
  hybrid: [passage],
  timings: {
    query_embedding_ms: 1,
    vector_search_ms: 2,
    lexical_search_ms: 3,
    hybrid_fusion_ms: 0.1,
    total_ms: 6.1,
    eligible_document_count: 1,
    retrieved_passage_count: 1,
    model_revision: 'synthetic-revision',
  },
};

describe('InternalRetrievalClient', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
  });

  function client(timeoutMs = 2_000): InternalRetrievalClient {
    return new InternalRetrievalClient('synthetic-service-token', {
      baseUrl: 'https://ai.internal',
      allowedHosts: ['ai.internal'],
      allowedPorts: [443],
      production: false,
      allowLocalhost: false,
      timeoutMs,
    });
  }

  it('validates and serializes a strict v1 request with explicit HT jurisdiction', async () => {
    global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: async () => result });
    await expect(client().retrieve({
      contract_version: 'legal-retrieval/v1', query: 'synthetic fixture', language: 'fr',
      unexpected_approval: true,
    })).rejects.toThrow(TypeError);
    expect(global.fetch).not.toHaveBeenCalled();

    await expect(client().retrieve({
      contract_version: 'legal-retrieval/v1', query: 'synthetic fixture', language: 'fr',
      document_types: ['law'], top_k: 5,
    })).resolves.toEqual(result);
    const [url, options] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://ai.internal/internal/v1/retrieve');
    expect(options.redirect).toBe('manual');
    expect(options.headers).toMatchObject({
      authorization: 'Bearer synthetic-service-token',
      'content-type': 'application/json',
    });
    const body = JSON.parse(options.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      contract_version: 'legal-retrieval/v1', query: 'synthetic fixture', jurisdictions: ['HT'],
      language: 'fr', document_types: ['law'], top_k: 5,
    });
    expect(body.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((options.headers as Record<string, string>)['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('rejects invalid requests and unsupported or malformed responses', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200, ok: true, json: async () => ({ ...result, contract_version: 'v2' }),
    });
    await expect(client().retrieve({
      contract_version: 'legal-retrieval/v1', query: 'query', language: 'fr', jurisdictions: ['US'],
    })).rejects.toThrow(TypeError);
    await expect(client().retrieve({
      contract_version: 'legal-retrieval/v1', query: 'query', language: 'fr',
    })).rejects.toBeInstanceOf(BadGatewayException);
    global.fetch = jest.fn().mockResolvedValue({
      status: 200, ok: true, json: async () => { throw new Error('synthetic malformed private JSON'); },
    });
    await expect(client().retrieve({
      contract_version: 'legal-retrieval/v1', query: 'query', language: 'fr',
    })).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('maps timeouts, connection failures, and upstream errors without exposing details', async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn((_url: string, options: RequestInit) => new Promise((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(new Error('synthetic private timeout')), { once: true });
    })) as jest.Mock;
    const timed = client(100).retrieve({ contract_version: 'legal-retrieval/v1', query: 'q', language: 'ht' });
    const timeoutExpectation = expect(timed).rejects.toBeInstanceOf(ServiceUnavailableException);
    await jest.advanceTimersByTimeAsync(100);
    await timeoutExpectation;
    jest.useRealTimers();

    global.fetch = jest.fn().mockRejectedValue(new Error('synthetic private connection detail'));
    await expect(client().retrieve({ contract_version: 'legal-retrieval/v1', query: 'q', language: 'ht' }))
      .rejects.toMatchObject({ response: expect.objectContaining({ code: 'ai_engine_unavailable' }) });
    global.fetch = jest.fn().mockResolvedValue({ status: 503, ok: false });
    await expect(client().retrieve({ contract_version: 'legal-retrieval/v1', query: 'q', language: 'ht' }))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
