import { randomBytes, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import pg from 'pg';

const { Client } = pg;
const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const postgresBin = process.env.POSTGRES_BIN || (process.platform === 'win32'
  ? 'C:\\Program Files\\PostgreSQL\\18\\bin'
  : '');
const binary = (name) => join(postgresBin, `${name}${process.platform === 'win32' ? '.exe' : ''}`);
const root = mkdtempSync(join(tmpdir(), 'juripredict-isolated-e2e-'));
const ownershipToken = randomUUID();
const marker = join(root, '.juripredict-test-cluster-owner');
writeFileSync(marker, ownershipToken, { flag: 'wx' });
const emptyTestEnv = join(root, 'empty-test-env');
writeFileSync(emptyTestEnv, '', { flag: 'wx' });
const dataDir = join(root, 'data');
const passwordFile = join(root, 'bootstrap-password.txt');
const password = randomBytes(32).toString('hex');
const dbName = `juripredict_${randomUUID().replaceAll('-', '').slice(0, 12)}_test`;
const port = await reservePort();
const postgresUrl = (database) => `postgresql://postgres:${password}@127.0.0.1:${port}/${database}`;
let serverStarted = false;
let workflowCompleted = false;
let serverProcess;

function run(file, args, options = {}) {
  const result = spawnSync(file, args, { cwd: backendRoot, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${file} failed with exit code ${result.status ?? 1}`);
}

try {
  writeFileSync(passwordFile, `${password}\n`, { encoding: 'ascii', flag: 'wx' });
  run(binary('initdb'), [
    '-D', dataDir,
    '-U', 'postgres',
    '--pwfile', passwordFile,
    '--auth-local=scram-sha-256',
    '--auth-host=scram-sha-256',
    '--encoding=UTF8',
    '--no-instructions',
  ]);
  rmSync(passwordFile, { force: true });
  if (process.platform === 'win32') {
    // pg_ctl's Windows startup path tries to create a restricted token, which
    // is denied by some managed Windows runners (ERROR_INVALID_PARAMETER).
    // Start the isolated server process directly; it still uses the fresh
    // SCRAM-authenticated cluster and loopback-only listener initialized above.
    const logFd = openSync(join(root, 'postgres.log'), 'a');
    serverProcess = spawn(binary('postgres'), [
      '-D', dataDir,
      '-h', '127.0.0.1',
      '-p', String(port),
      '-c', 'listen_addresses=127.0.0.1',
    ], {
      cwd: backendRoot,
      detached: true,
      windowsHide: true,
      stdio: ['ignore', logFd, logFd],
    });
    closeSync(logFd);
    serverStarted = true;
    await waitForPostgres(serverProcess);
  } else {
    run(binary('pg_ctl'), [
      '-D', dataDir,
      '-l', join(root, 'postgres.log'),
      '-o', `-h 127.0.0.1 -p ${port} -c listen_addresses=127.0.0.1`,
      '-w', '-t', '60', 'start',
    ]);
    serverStarted = true;
  }

  const admin = new Client({ connectionString: postgresUrl('postgres'), ssl: false });
  await admin.connect();
  try {
    const server = await admin.query(`SELECT host(inet_server_addr()) AS address, current_setting('server_version') AS version`);
    if (server.rows[0].address !== '127.0.0.1') {
      throw new Error('The temporary server did not bind to the IPv4 loopback address.');
    }
    console.log(`Ephemeral cluster isolated: postgres=${server.rows[0].version}; address=${server.rows[0].address}; port=${port}; database=${dbName}`);
    await admin.query('CREATE ROLE anon NOLOGIN');
    await admin.query('CREATE ROLE authenticated NOLOGIN');
    await admin.query(`CREATE DATABASE "${dbName}"`);
  } finally {
    await admin.end();
  }

  const testEnv = {
    ...process.env,
    TEST_DATABASE_URL: postgresUrl(dbName),
    DOTENV_CONFIG_PATH: emptyTestEnv,
    NODE_ENV: 'test',
    SUPABASE_URL: 'http://127.0.0.1:54321',
    SUPABASE_ANON_KEY: 'test-only-anon-key-not-valid-outside-tests',
    AI_PROVIDER: 'unavailable',
  };
  delete testEnv.DATABASE_URL;
  delete testEnv.DB_HOST;
  delete testEnv.DB_PORT;
  delete testEnv.DB_USER;
  delete testEnv.DB_PASSWORD;
  delete testEnv.DB_DATABASE;
  for (const [step, action] of [['setup', 'setup'], ['migrate', 'migrate'], ['rls-security', 'rls-security'], ['verify', 'verify'], ['e2e', 'e2e']]) {
    console.log(`\n> node scripts/test-database.mjs ${action} (${step})`);
    run(process.execPath, ['scripts/test-database.mjs', action], {
      env: testEnv,
    });
  }
  workflowCompleted = true;
  console.log('\nIsolated PostgreSQL E2E completed successfully. The temporary cluster will now be stopped and removed.');
} finally {
  if (serverStarted) {
    const stop = spawnSync(binary('pg_ctl'), ['-D', dataDir, '-m', 'fast', '-w', '-t', '60', 'stop'], { cwd: backendRoot, stdio: 'inherit' });
    if (stop.error || stop.status !== 0) {
      throw new Error('Could not stop the temporary test cluster; its data directory was retained for inspection.');
    }
    serverProcess?.unref();
  }
  if (!workflowCompleted) {
    console.error(`Temporary PostgreSQL cluster retained for failure investigation: ${root}`);
  } else {
    const resolvedRoot = realpathSync(root);
    const resolvedTemp = realpathSync(tmpdir());
    const relativePath = relative(resolvedTemp, resolvedRoot);
    const isContained = relativePath && !relativePath.startsWith(`..${sep}`) && relativePath !== '..';
    const ownsDirectory = readFileSync(marker, 'utf8') === ownershipToken;
    if (!isContained || !ownsDirectory) {
      throw new Error('Temporary cluster ownership/path check failed; the data directory was retained.');
    }
    rmSync(resolvedRoot, { recursive: true, force: false });
  }
}

async function reservePort() {
  const server = createServer();
  await new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise);
    server.listen(0, '127.0.0.1', resolvePromise);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not reserve a local TCP port.');
  const { port: chosenPort } = address;
  await new Promise((resolvePromise, rejectPromise) => server.close((error) => error ? rejectPromise(error) : resolvePromise()));
  return chosenPort;
}

async function waitForPostgres(processHandle) {
  const deadline = Date.now() + 30000;
  let lastError;
  while (Date.now() < deadline) {
    if (processHandle.exitCode !== null) {
      throw new Error(`The isolated PostgreSQL process exited during startup (code ${processHandle.exitCode}).`);
    }
    const probe = new Client({ connectionString: postgresUrl('postgres'), ssl: false, connectionTimeoutMillis: 1000 });
    try {
      await probe.connect();
      const result = await probe.query(`SELECT host(inet_server_addr()) AS address`);
      if (result.rows[0]?.address !== '127.0.0.1') {
        throw new Error('The isolated PostgreSQL process is not bound to IPv4 loopback.');
      }
      await probe.end();
      console.log('Isolated PostgreSQL process is accepting SCRAM-authenticated connections on loopback.');
      return;
    } catch (error) {
      lastError = error;
      await probe.end().catch(() => undefined);
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
    }
  }
  throw new Error(`PostgreSQL did not become ready on its isolated loopback port: ${lastError?.message ?? 'timeout'}`);
}
