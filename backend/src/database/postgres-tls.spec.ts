import { postgresCaPath, postgresTlsOptions, RENDER_SECRET_CA_PATH, TlsFileSystem } from './postgres-tls';

const CA = '-----BEGIN CERTIFICATE-----\nfake\n-----END CERTIFICATE-----\n';

/** In-memory file system: `files` exist, everything else does not. */
function fakeFs(platform: NodeJS.Platform, files: string[] = []): TlsFileSystem {
  return {
    platform,
    exists: (path) => files.includes(path),
    read: (path) => {
      if (!files.includes(path)) throw new Error(`ENOENT: no such file or directory, open '${path}'`);
      return CA;
    },
  };
}

const remote = { DATABASE_URL: 'postgresql://u:p@aws-0-us-east-1.pooler.supabase.com:5432/postgres', NODE_ENV: 'production' };

describe('PostgreSQL TLS policy', () => {
  it('allows plaintext only for explicit non-production loopback configuration', () => {
    expect(postgresTlsOptions({ DB_HOST: 'localhost', DB_SSL: 'false', NODE_ENV: 'development' } as never)).toBe(false);
    expect(postgresTlsOptions({ DB_HOST: 'db.example.test', DB_SSL: 'false', NODE_ENV: 'production' } as never)).toEqual({ rejectUnauthorized: true });
    expect(postgresTlsOptions({ DB_HOST: 'localhost', DB_SSL: 'false', NODE_ENV: 'production' } as never)).toEqual({ rejectUnauthorized: true });
  });

  it('loads the CA from PG_SSL_CA_PATH and keeps certificate verification on', () => {
    const fs = fakeFs('linux', [RENDER_SECRET_CA_PATH]);
    expect(postgresTlsOptions({ ...remote, PG_SSL_CA_PATH: RENDER_SECRET_CA_PATH } as never, fs)).toEqual({
      rejectUnauthorized: true,
      ca: CA,
    });
  });

  it('prefers PG_SSL_CA_PATH over the legacy DB_SSL_CA_PATH, which keeps working alone', () => {
    const fs = fakeFs('linux', ['/certs/new.crt', '/certs/legacy.crt']);
    expect(postgresCaPath({ PG_SSL_CA_PATH: '/certs/new.crt', DB_SSL_CA_PATH: '/certs/legacy.crt' } as never, fs)).toBe('/certs/new.crt');
    expect(postgresCaPath({ DB_SSL_CA_PATH: '/certs/legacy.crt' } as never, fs)).toBe('/certs/legacy.crt');
    expect(postgresCaPath({ PG_SSL_CA_PATH: '  "/certs/new.crt"  ' } as never, fs)).toBe('/certs/new.crt');
  });

  it('refuses a Windows path on Linux with an actionable message instead of ENOENT', () => {
    const fs = fakeFs('linux');
    for (const path of ['C:\\prod-ca-2021.crt', 'C:/certs/ca.crt', 'C:prod-ca-2021.crt', '\\\\server\\certs\\ca.crt']) {
      expect(() => postgresTlsOptions({ ...remote, DB_SSL_CA_PATH: path } as never, fs)).toThrow(
        `set PG_SSL_CA_PATH=${RENDER_SECRET_CA_PATH}`,
      );
    }
  });

  it('accepts a Windows path for local development on Windows', () => {
    const fs = fakeFs('win32', ['C:\\prod-ca-2021.crt']);
    expect(postgresTlsOptions({ ...remote, DB_SSL_CA_PATH: 'C:\\prod-ca-2021.crt' } as never, fs)).toEqual({
      rejectUnauthorized: true,
      ca: CA,
    });
  });

  it('uses the Render secret file by default on Render, and the system trust store otherwise', () => {
    expect(postgresTlsOptions({ ...remote, RENDER: 'true' } as never, fakeFs('linux', [RENDER_SECRET_CA_PATH]))).toEqual({
      rejectUnauthorized: true,
      ca: CA,
    });
    expect(postgresTlsOptions({ ...remote, RENDER: 'true' } as never, fakeFs('linux'))).toEqual({ rejectUnauthorized: true });
    expect(postgresTlsOptions(remote as never, fakeFs('linux', [RENDER_SECRET_CA_PATH]))).toEqual({ rejectUnauthorized: true });
  });

  it('reports a missing certificate file clearly', () => {
    expect(() => postgresTlsOptions({ ...remote, PG_SSL_CA_PATH: '/etc/secrets/missing.crt' } as never, fakeFs('linux'))).toThrow(
      'PostgreSQL CA certificate not found at /etc/secrets/missing.crt',
    );
  });
});
