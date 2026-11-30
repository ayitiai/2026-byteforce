import { URL } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { isIP } from 'node:net';

const testEnvFile = '.env.test';
const testEnvContents = existsSync(testEnvFile) ? readFileSync(testEnvFile, 'utf8') : '';
const fileDatabaseUrl = testEnvContents.match(/^\s*TEST_DATABASE_URL\s*=\s*["']?([^"'#\r\n]+)["']?\s*$/m)?.[1]?.trim();
const databaseUrl = process.env.TEST_DATABASE_URL ?? fileDatabaseUrl;
if (!databaseUrl) {
  throw new Error(
    'Database E2E tests require TEST_DATABASE_URL for a dedicated local database named *_test; .env is intentionally not loaded.',
  );
}

const parsedDatabaseUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedDatabaseUrl.pathname.replace(/^\//, ''));
if (!['postgres:', 'postgresql:'].includes(parsedDatabaseUrl.protocol)) {
  throw new Error('Database E2E tests require a postgres or postgresql URL.');
}
const databaseHost = parsedDatabaseUrl.hostname.replace(/^\[|\]$/g, '');
if (!(databaseHost === '::1' || (isIP(databaseHost) === 4 && databaseHost.startsWith('127.')))) {
  throw new Error('Database E2E tests only permit a loopback PostgreSQL host.');
}
if (!/(?:^|_)test$/i.test(databaseName)) {
  throw new Error('Database E2E tests require a dedicated database whose name ends in _test.');
}

process.env.DB_HOST = databaseHost;
process.env.DB_PORT = parsedDatabaseUrl.port || '5432';
process.env.DB_USER = decodeURIComponent(parsedDatabaseUrl.username);
process.env.DB_PASSWORD = decodeURIComponent(parsedDatabaseUrl.password);
process.env.DB_DATABASE = databaseName;
process.env.TEST_DATABASE_URL = databaseUrl;
// dotenv/config in the TypeORM data source must not refill the hosted URL from .env.
process.env.DATABASE_URL = databaseUrl;
process.env.DB_SSL = 'false';
process.env.SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.SUPABASE_ANON_KEY = 'test-only-anon-key-not-valid-outside-tests';
process.env.JWT_ACCESS_SECRET = 'test-only-access-secret-not-valid-outside-tests-32chars';
process.env.JWT_REFRESH_SECRET = 'test-only-refresh-secret-not-valid-outside-tests-32chars';
process.env.OBSERVE_APP_KEY = 'test-only-observe-key';
process.env.OBSERVE_APP_SECRET = 'test-only-observe-secret';
process.env.PORT = '0';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.AI_PROVIDER = 'unavailable';
process.env.AI_API_KEY = '';
process.env.API_KEY = '';
process.env.AI_ENDPOINT = '';
process.env.API_ENDPOINT = '';
