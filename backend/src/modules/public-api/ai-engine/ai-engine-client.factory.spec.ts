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
