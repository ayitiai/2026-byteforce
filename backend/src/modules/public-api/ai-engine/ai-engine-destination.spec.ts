import { validateAIEngineDestination } from './ai-engine-destination';

const options = (baseUrl: string, override: Partial<Parameters<typeof validateAIEngineDestination>[0]> = {}) => ({
  baseUrl,
  allowedHosts: ['ai.example.com'],
  allowedPorts: [443],
  production: true,
  allowLocalhost: false,
  ...override,
});

describe('validateAIEngineDestination', () => {
  it('allows an allowlisted HTTPS host on the approved port', () => {
    expect(validateAIEngineDestination(options('https://ai.example.com')).hostname).toBe('ai.example.com');
  });
  it.each([
    'https://other.example.com', 'http://ai.example.com', 'http://127.0.0.1',
    'https://10.1.2.3', 'https://192.168.1.5', 'https://169.254.169.254',
    'https://user:pass@ai.example.com', 'https://ai.example.com/?token=x',
    'https://ai.example.com/#fragment', 'https://ai.example.com:8443',
  ])('rejects unsafe destination %s', (baseUrl) => {
    expect(() => validateAIEngineDestination(options(baseUrl))).toThrow();
  });
  it('allows an explicitly configured loopback destination only in development', () => {
    expect(validateAIEngineDestination(options('http://localhost:8000', {
      production: false, allowLocalhost: true, allowedPorts: [8000],
    })).hostname).toBe('localhost');
  });
  it('allows an exact allowlisted private DNS name over HTTPS', () => {
    expect(validateAIEngineDestination(options('https://ai.internal', { allowedHosts: ['ai.internal'] })).hostname).toBe('ai.internal');
  });
  it('rejects loopback and IP destinations in production or without the explicit development opt-in', () => {
    expect(() => validateAIEngineDestination(options('https://localhost'))).toThrow();
    expect(() => validateAIEngineDestination(options('http://127.0.0.1:8000', {
      production: false, allowedPorts: [8000],
    }))).toThrow();
  });
});
