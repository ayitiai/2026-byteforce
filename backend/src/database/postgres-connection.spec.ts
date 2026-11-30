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
