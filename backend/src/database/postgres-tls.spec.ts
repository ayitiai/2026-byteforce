import { postgresTlsOptions } from './postgres-tls';

describe('PostgreSQL TLS policy', () => {
  it('allows plaintext only for explicit non-production loopback configuration', () => {
    expect(postgresTlsOptions({ DB_HOST: 'localhost', DB_SSL: 'false', NODE_ENV: 'development' } as never)).toBe(false);
    expect(postgresTlsOptions({ DB_HOST: 'db.example.test', DB_SSL: 'false', NODE_ENV: 'production' } as never)).toEqual({ rejectUnauthorized: true });
    expect(postgresTlsOptions({ DB_HOST: 'localhost', DB_SSL: 'false', NODE_ENV: 'production' } as never)).toEqual({ rejectUnauthorized: true });
  });
});
