import { postgresTlsOptions } from './postgres-tls';

export type PostgresConnectionOptions =
  | { url: string; ssl: false | { rejectUnauthorized: true; ca?: string } }
  | {
      host: string;
      port: number;
      username: string;
      password: string;
      database: string;
      ssl: false | { rejectUnauthorized: true; ca?: string };
    };

/** Build a TypeORM connection from a Supabase pooler URL or the legacy DB_* fields. */
export function postgresConnectionOptions(env: NodeJS.ProcessEnv = process.env): PostgresConnectionOptions {
  const databaseUrl = env.DATABASE_URL?.trim();
  if (databaseUrl) {
    let parsed: URL;
    try {
      parsed = new URL(databaseUrl);
    } catch {
      throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
    }
    if (
      !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
      !parsed.hostname ||
      !parsed.username ||
      !parsed.password ||
      parsed.pathname.length < 2
    ) {
      throw new Error('DATABASE_URL must include a PostgreSQL host, database, username, and password');
    }
    // Keep SSL policy in one place. pg-connection-string otherwise parses
    // sslmode from the URL and can replace the explicit, verified TLS object.
    // CA path precedence: PG_SSL_CA_PATH, DB_SSL_CA_PATH (legacy), then sslrootcert in the URL.
    const caPath =
      env.PG_SSL_CA_PATH?.trim() || env.DB_SSL_CA_PATH?.trim() || parsed.searchParams.get('sslrootcert') || undefined;
    for (const parameter of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'sslpassword', 'ssl']) {
      parsed.searchParams.delete(parameter);
    }
    const tlsEnv = caPath ? { ...env, PG_SSL_CA_PATH: caPath } : env;
    return { url: parsed.toString(), ssl: postgresTlsOptions(tlsEnv) };
  }

  const host = env.DB_HOST?.trim();
  const username = env.DB_USER?.trim();
  const password = env.DB_PASSWORD;
  const database = env.DB_DATABASE?.trim();
  if (!host || !username || !password || !database) {
    throw new Error('Configure DATABASE_URL or all of DB_HOST, DB_USER, DB_PASSWORD, and DB_DATABASE');
  }
  const rawPort = env.DB_PORT?.trim() || '5432';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port');
  }
  return { host, port, username, password, database, ssl: postgresTlsOptions(env) };
}
