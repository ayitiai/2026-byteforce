import { existsSync, readFileSync } from 'node:fs';

/**
 * Supabase root CA uploaded as a Render "Secret File" named prod-ca-2021.crt
 * (Render mounts secret files under /etc/secrets/).
 */
export const RENDER_SECRET_CA_PATH = '/etc/secrets/prod-ca-2021.crt';

export type PostgresTlsOptions = false | { rejectUnauthorized: true; ca?: string };

export interface TlsFileSystem {
  platform: NodeJS.Platform;
  exists: (path: string) => boolean;
  read: (path: string) => string;
}

const nodeFileSystem: TlsFileSystem = {
  platform: process.platform,
  exists: existsSync,
  read: (path) => readFileSync(path, 'utf8'),
};

// "C:\prod-ca-2021.crt", "C:/certs/ca.crt", drive-relative "C:ca.crt" or a UNC share "\\server\certs\ca.crt".
const WINDOWS_PATH = /^(?:[A-Za-z]:|\\)/;

/**
 * CA certificate path used to verify the PostgreSQL server, in order:
 * PG_SSL_CA_PATH, then the legacy DB_SSL_CA_PATH, then (on Render only) the
 * secret file /etc/secrets/prod-ca-2021.crt when it exists. Undefined means the
 * system trust store is used; verification stays on either way.
 */
export function postgresCaPath(env: NodeJS.ProcessEnv = process.env, fs: TlsFileSystem = nodeFileSystem): string | undefined {
  const configured = clean(env.PG_SSL_CA_PATH) || clean(env.DB_SSL_CA_PATH);
  if (configured) {
    if (fs.platform !== 'win32' && WINDOWS_PATH.test(configured)) {
      throw new Error(
        `PG_SSL_CA_PATH (or DB_SSL_CA_PATH) is a Windows path (${configured}) but the server runs on ${fs.platform}. ` +
          `On Render, upload the Supabase certificate as the secret file prod-ca-2021.crt and set PG_SSL_CA_PATH=${RENDER_SECRET_CA_PATH}.`,
      );
    }
    return configured;
  }
  if (env.RENDER === 'true' && fs.exists(RENDER_SECRET_CA_PATH)) return RENDER_SECRET_CA_PATH;
  return undefined;
}

export function postgresTlsOptions(env: NodeJS.ProcessEnv = process.env, fs: TlsFileSystem = nodeFileSystem): PostgresTlsOptions {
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
  const caPath = postgresCaPath(env, fs);
  if (!caPath) return { rejectUnauthorized: true };
  if (!fs.exists(caPath)) {
    throw new Error(
      `PostgreSQL CA certificate not found at ${caPath} (PG_SSL_CA_PATH). ` +
        `On Render, add the secret file prod-ca-2021.crt and set PG_SSL_CA_PATH=${RENDER_SECRET_CA_PATH}.`,
    );
  }
  return { rejectUnauthorized: true, ca: fs.read(caPath) };
}

/** Trims spaces and surrounding quotes copied from a .env file. */
function clean(value: string | undefined): string {
  return (value ?? '').trim().replace(/^(["'])(.*)\1$/, '$2').trim();
}
