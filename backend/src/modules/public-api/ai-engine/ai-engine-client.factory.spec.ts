import { createAIEngineClient } from './ai-engine-client.factory';
import { HttpAIEngineClient } from './http-ai-engine.client';
import { UnavailableAIEngineClient } from './unavailable-ai-engine.client';

describe('createAIEngineClient', () => {
  it('preserves fail-closed unavailability when both settings are absent', () => {
    expect(createAIEngineClient({ production: true, allowLocalhost: false })).toBeInstanceOf(UnavailableAIEngineClient);
  });
  it.each([
    { baseUrl: 'https://ai.example.com', serviceToken: undefined },
    { baseUrl: undefined, serviceToken: 'configured' },
  ])('rejects partial credentials/configuration', (settings) => {
    expect(() => createAIEngineClient({ ...settings, production: true, allowLocalhost: false })).toThrow(/configured together/);
  });
  it('rejects a missing host allowlist or service token for an active destination', () => {
    expect(() => createAIEngineClient({ baseUrl: 'https://ai.example.com', serviceToken: 'configured', production: true, allowLocalhost: false }))
      .toThrow(/AI_ENGINE_ALLOWED_HOSTS/);
    expect(() => createAIEngineClient({ baseUrl: 'https://ai.example.com', serviceToken: '', allowedHosts: ['ai.example.com'], production: true, allowLocalhost: false }))
      .toThrow(/configured together/);
  });
  it('creates the HTTP client only after validating destination and bounds', () => {
    expect(createAIEngineClient({
      baseUrl: 'https://ai.example.com', serviceToken: 'configured', allowedHosts: ['ai.example.com'],
      production: true, allowLocalhost: false,
    })).toBeInstanceOf(HttpAIEngineClient);
    expect(() => createAIEngineClient({
      baseUrl: 'https://ai.example.com', serviceToken: 'configured', allowedHosts: ['ai.example.com'],
      allowedPorts: [443], production: true, allowLocalhost: false, answerTimeoutMs: 20,
    })).toThrow(/between 100 and 120000/);
  });
});

describe('createAIEngineClient timeout bounds (demo mode)', () => {
  const base = { baseUrl: 'http://127.0.0.1:8000', serviceToken: 'x'.repeat(40), allowLocalhost: true, allowedPorts: [8000] };
  it('keeps the 120 s bound outside demo mode and in production', () => {
    expect(() => createAIEngineClient({ ...base, production: false, answerTimeoutMs: 300_000 })).toThrow('between 100 and 120000');
    expect(() => createAIEngineClient({ ...base, production: true, demoMode: true, answerTimeoutMs: 300_000 })).toThrow();
  });
  it('allows up to 300 s for the local demo', () => {
    expect(() => createAIEngineClient({ ...base, production: false, demoMode: true, answerTimeoutMs: 300_000 })).not.toThrow();
  });
});
