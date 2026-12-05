import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { postgresConnectionOptions } from './postgres-connection';

describe('postgresConnectionOptions', () => {
  it('accepts the documented Supabase PostgreSQL URL without exposing it in errors', () => {
    const options = postgresConnectionOptions({
      DATABASE_URL: 'postgresql://db-user:very-private-password@db.example.test:5432/postgres?sslmode=require',
      NODE_ENV: 'production',
    });
    expect(options).toEqual({
      url: 'postgresql://db-user:very-private-password@db.example.test:5432/postgres',
      ssl: { rejectUnauthorized: true },
    });
  });

  it('loads the CA certificate from PG_SSL_CA_PATH ahead of DB_SSL_CA_PATH and sslrootcert', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pg-ca-'));
    const ca = join(dir, 'prod-ca-2021.crt');
    writeFileSync(ca, 'test-ca');
    try {
      const options = postgresConnectionOptions({
        DATABASE_URL: `postgresql://u:p@db.example.test:5432/postgres?sslrootcert=${encodeURIComponent(join(dir, 'other.crt'))}`,
        DB_SSL_CA_PATH: join(dir, 'legacy.crt'),
        PG_SSL_CA_PATH: ca,
        NODE_ENV: 'production',
      });
      expect(options).toEqual({ url: 'postgresql://u:p@db.example.test:5432/postgres', ssl: { rejectUnauthorized: true, ca: 'test-ca' } });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps supporting the explicit DB_* connection fields', () => {
    expect(postgresConnectionOptions({
      DB_HOST: 'localhost', DB_PORT: '5433', DB_USER: 'app', DB_PASSWORD: 'private',
      DB_DATABASE: 'juripredict', DB_SSL: 'false', NODE_ENV: 'development',
    })).toEqual({
      host: 'localhost', port: 5433, username: 'app', password: 'private', database: 'juripredict', ssl: false,
    });
  });

  it('rejects missing database credentials without echoing values', () => {
    expect(() => postgresConnectionOptions({})).toThrow(
      'Configure DATABASE_URL or all of DB_HOST, DB_USER, DB_PASSWORD, and DB_DATABASE',
    );
  });

  it('rejects malformed URLs without echoing credentials', () => {
    expect(() => postgresConnectionOptions({ DATABASE_URL: 'not-a-postgres-url' })).toThrow(
      'DATABASE_URL must be a valid PostgreSQL connection URL',
    );
  });
});
