import { readFileSync } from 'node:fs';

export function postgresTlsOptions(env: NodeJS.ProcessEnv = process.env): false | { rejectUnauthorized: true; ca?: string } {
  let host = env.DB_HOST ?? '';
  if (!host && env.DATABASE_URL) {
    try {
      host = new URL(env.DATABASE_URL).hostname;
    } catch {
      // The connection URL validator reports malformed input without echoing credentials.
    }
  }
  const isLoopback = ['localhost', '127.0.0.1', '::1'].includes(host);
  if (env.DB_SSL === 'false' && env.NODE_ENV !== 'production' && isLoopback) return false;
  if (env.DB_SSL_CA_PATH) {
    return { rejectUnauthorized: true, ca: readFileSync(env.DB_SSL_CA_PATH, 'utf8') };
  }
  return { rejectUnauthorized: true };
}
