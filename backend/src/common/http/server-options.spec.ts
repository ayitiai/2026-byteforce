import { swaggerEnabled, trustProxyHops } from './server-options';

describe('trustProxyHops', () => {
  it('accepts only a small positive hop count', () => {
    expect(trustProxyHops('1')).toBe(1);
    expect(trustProxyHops(' 2 ')).toBe(2);
    for (const unsafe of [undefined, '', '0', '-1', 'true', '1.5', '10.0.0.1', 'loopback', '6']) {
      expect(trustProxyHops(unsafe)).toBe(0);
    }
  });
});

describe('swaggerEnabled', () => {
  it('is never served in production, even when asked', () => {
    expect(swaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: 'true' })).toBe(false);
  });

  it('is off on staging unless explicitly enabled', () => {
    expect(swaggerEnabled({ NODE_ENV: 'staging' })).toBe(false);
    expect(swaggerEnabled({ NODE_ENV: 'staging', SWAGGER_ENABLED: 'true' })).toBe(true);
  });

  it('stays on for local development and tests unless turned off', () => {
    expect(swaggerEnabled({})).toBe(true);
    expect(swaggerEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(swaggerEnabled({ NODE_ENV: 'test', SWAGGER_ENABLED: 'false' })).toBe(false);
  });
});
