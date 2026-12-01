import { spawnSync } from 'node:child_process';
import { isIP } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const action = process.argv[2];
const actions = ['setup', 'migrate', 'verify', 'e2e', 'show', 'revert', 'rls-security'];
if (!actions.includes(action)) {
  console.error(`Usage: node scripts/test-database.mjs <${actions.join('|')}>`);
  process.exit(2);
}

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const testEnvFile = resolve(backendRoot, '.env.test');
const testEnvText = existsSync(testEnvFile) ? readFileSync(testEnvFile, 'utf8') : '';
const fileTestUrl = testEnvText.match(/^\s*TEST_DATABASE_URL\s*=\s*["']?([^"'#\r\n]+)["']?\s*$/m)?.[1]?.trim();
const rawTestUrl = process.env.TEST_DATABASE_URL?.trim() || fileTestUrl;
const appEnvFile = resolve(backendRoot, '.env');
const appEnvText = existsSync(appEnvFile) ? readFileSync(appEnvFile, 'utf8') : '';
const configuredDatabaseUrl = process.env.DATABASE_URL?.trim()
  || appEnvText.match(/^\s*DATABASE_URL\s*=\s*["']?([^"'#\r\n]+)["']?\s*$/m)?.[1]?.trim();
if (!rawTestUrl) {
  throw new Error('Set TEST_DATABASE_URL to a dedicated loopback PostgreSQL database ending in _test.');
}
let testUrl;
try {
  testUrl = new URL(rawTestUrl);
} catch {
  throw new Error('TEST_DATABASE_URL must be an absolute PostgreSQL URL.');
}
if (!['postgres:', 'postgresql:'].includes(testUrl.protocol)) {
  throw new Error('TEST_DATABASE_URL must use the postgres or postgresql scheme.');
}

const host = testUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');
const databaseName = decodeURIComponent(testUrl.pathname.replace(/^\//, ''));
if (!['127.0.0.1', '::1'].includes(host)) {
  throw new Error('Refusing a non-loopback TEST_DATABASE_URL host.');
}
if (!/(?:^|_)test$/i.test(databaseName)) {
  throw new Error('Refusing a database whose name does not end in _test.');
}
if (!testUrl.username || !testUrl.password) {
  throw new Error('TEST_DATABASE_URL must include the local test database user and password.');
}
if (configuredDatabaseUrl) {
  let configuredUrl;
  try { configuredUrl = new URL(configuredDatabaseUrl); } catch { configuredUrl = undefined; }
  if (configuredUrl && configuredUrl.hostname === testUrl.hostname
    && (configuredUrl.port || '5432') === (testUrl.port || '5432')
    && decodeURIComponent(configuredUrl.pathname.replace(/^\//, '')) === databaseName) {
    throw new Error('TEST_DATABASE_URL matches the configured application database identity; refusing to continue.');
  }
}

const env = {
  ...process.env,
  // dotenv/config in the TypeORM data source will otherwise refill DATABASE_URL
  // from backend/.env after this child process starts.
  DATABASE_URL: rawTestUrl,
  DB_HOST: host,
  DB_PORT: testUrl.port || '5432',
  DB_USER: decodeURIComponent(testUrl.username),
  DB_PASSWORD: decodeURIComponent(testUrl.password),
  DB_DATABASE: databaseName,
  DB_SSL: 'false',
  NODE_ENV: 'test',
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_ANON_KEY: 'test-only-anon-key-not-valid-outside-tests',
  AI_PROVIDER: 'unavailable',
};

const client = new Client({ connectionString: rawTestUrl, ssl: false, connectionTimeoutMillis: 5000 });
await client.connect();
try {
  const identity = await client.query(`
    SELECT current_database() AS database,
      host(inet_server_addr()) AS server_address,
      current_setting('server_version') AS server_version,
      current_user AS database_role
  `);
  const address = identity.rows[0].server_address;
  const isLoopbackAddress = address === '::1' || (isIP(address) === 4 && address.startsWith('127.'));
  if (identity.rows[0].database !== databaseName || (!isLoopbackAddress && !isPrivateAddress(address))) {
    throw new Error('Connected PostgreSQL identity is not the requested local test target; refusing to continue.');
  }
  if (identity.rows[0].database_role !== decodeURIComponent(testUrl.username)
    || Number(identity.rows[0].server_version.split('.')[0]) !== 17) {
    throw new Error('The isolated test database must use PostgreSQL 17 and a valid database role.');
  }
  console.log(`Test database verified: database=${databaseName}; server=${address}; PostgreSQL=${identity.rows[0].server_version}; environment=loopback-test`);
  const marker = await client.query(`
    SELECT shobj_description(oid, 'pg_database') AS value
    FROM pg_database WHERE datname = current_database()
  `);
  const markerValue = marker.rows[0]?.value;
  const expectedMarker = 'juripredict:isolated-test:v1';

  if (action === 'setup') {
    const availableVector = await client.query(`SELECT default_version FROM pg_available_extensions WHERE name = 'vector'`);
    if (!availableVector.rowCount) throw new Error('pgvector is not available in the isolated PostgreSQL installation.');
    if (markerValue === expectedMarker) {
      const extension = await client.query(`SELECT 1 FROM pg_extension WHERE extname = 'uuid-ossp'`);
      const roles = await client.query(`SELECT rolname, rolcanlogin FROM pg_roles WHERE rolname IN ('anon', 'authenticated')`);
      if (!extension.rowCount || roles.rowCount !== 2 || roles.rows.some((row) => row.rolcanlogin)) {
        throw new Error('The marked test database is missing uuid-ossp or the expected NOLOGIN fixture roles.');
      }
      console.log('Setup already verified: isolated PostgreSQL 17 marker, uuid-ossp, NOLOGIN fixture roles, and pgvector availability are present.');
      process.exit(0);
    }
    const relations = await client.query(`
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
        AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp_%'
      LIMIT 1
    `);
    if (relations.rowCount) {
      throw new Error('Setup requires an empty test database; existing user relations were found. No schema changes were made.');
    }
    const roles = await client.query(`SELECT rolname, rolcanlogin FROM pg_roles WHERE rolname IN ('anon', 'authenticated')`);
    const names = new Map(roles.rows.map((row) => [row.rolname, row.rolcanlogin]));
    if (names.get('anon') === true || names.get('authenticated') === true) throw new Error('Test fixture roles anon and authenticated must not be login roles.');
    if (!names.has('anon')) await client.query('CREATE ROLE anon NOLOGIN');
    if (!names.has('authenticated')) await client.query('CREATE ROLE authenticated NOLOGIN');
    await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    const comment = await client.query(`SELECT format('COMMENT ON DATABASE %I IS %L', current_database(), $1::text) AS sql`, [expectedMarker]);
    await client.query(comment.rows[0].sql);
    console.log('Setup confirmed: empty isolated test database; uuid-ossp installed; test-only NOLOGIN roles created; pgvector is available for TypeORM migration.');
  } else {
    if (markerValue !== expectedMarker) {
      throw new Error('Test database marker missing; run guarded setup on a verified, empty, dedicated test database first.');
    }
  }

  if (action === 'migrate') {
    const extension = await client.query(`SELECT 1 FROM pg_extension WHERE extname = 'uuid-ossp'`);
    const vectorAvailable = await client.query(`SELECT 1 FROM pg_available_extensions WHERE name = 'vector'`);
    const roles = await client.query(`SELECT count(*)::int AS count FROM pg_roles WHERE rolname IN ('anon', 'authenticated') AND NOT rolcanlogin`);
    if (!extension.rowCount || !vectorAvailable.rowCount || roles.rows[0].count !== 2) {
      throw new Error('Required extensions or test-only cluster roles missing; run the guarded DB setup first.');
    }
    await client.end();
    const build = run(process.execPath, ['./node_modules/@nestjs/cli/bin/nest.js', 'build']);
    if (build !== 0) process.exit(build);
    const result = run(process.execPath, ['./node_modules/typeorm/cli.js', 'migration:run', '-d', 'dist/database/data-source.js']);
    process.exit(result);
  } else if (action === 'rls-security') {
    await client.end();
    process.exit(run(process.execPath, ['./scripts/test-rls-security.mjs']));
  } else if (action === 'verify' || action === 'e2e') {
    const result = await verifySchema(client);
    console.log(JSON.stringify(result, null, 2));
    if (result.errors.length) {
      throw new Error('Database schema verification failed; E2E was not started.');
    }
    if (action === 'e2e') {
      await client.end();
      process.exit(run(process.execPath, [
        '--experimental-vm-modules', './node_modules/jest/bin/jest.js',
        '--config', './test/jest-e2e.json', '--runInBand', ...process.argv.slice(3),
      ]));
    }
  } else if (action === 'show' || action === 'revert') {
    await client.end();
    if (action === 'revert') console.warn('Warning: reverting a migration can remove test schema/data. This command is restricted to a marked loopback test database.');
    const result = run(process.execPath, ['./node_modules/typeorm/cli.js', `migration:${action}`, '-d', 'dist/database/data-source.js']);
    process.exit(result);
  }
} finally {
  if (client._connected) await client.end().catch(() => undefined);
}

function run(command, args) {
  const child = spawnSync(command, args, {
    cwd: backendRoot,
    env,
    stdio: 'inherit',
  });
  if (child.error) throw child.error;
  return child.status ?? 1;
}

function isPrivateAddress(address) {
  if (!address) return false;
  const normalized = address.toLowerCase();
  if (normalized.startsWith('10.') || normalized.startsWith('192.168.')
    || /^172\.(1[6-9]|2\d|3[01])\./.test(normalized)) return true;
  return normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:');
}

async function verifySchema(db) {
  const migrationsExpected = [
    'InitialLegalCaseModel1794847931041',
    'SecurePublicSchemaRLS1794859226830',
    'KnowledgeBaseModel1794871317453',
    'LegalSourceFullTextSearch1794873886182',
    'LegalSourceVerificationMetadata1794875000000',
    'LegalAnalysisPersistence1794876000000',
    'LegalAnalysisOwnerCaseIntegrity1794876500000',
    'AdminAccountLifecycleAndAudit1794877000000',
    'EnforceBackendOnlyDataAccess1794878000000',
    'LegalChunkEmbeddings1794879000000',
    'RevokeResidualApiRoleGrants1794880000000',
  ];
  const tablesExpected = [
    'user', 'user-role', 'roles', 'legal_case', 'legal_case_revision',
    'legal_source', 'legal_source_chunk', 'legal_analysis', 'legal_action_step', 'admin_audit_log',
    'legal_chunk_embeddings',
  ];
  const migrationRows = await db.query('SELECT name FROM public.migrations ORDER BY timestamp')
    .catch(() => ({ rows: [] }));
  const applied = migrationRows.rows.map((row) => row.name);
  const missingMigrations = migrationsExpected.filter((name) => !applied.includes(name));
  const unexpectedMigrations = applied.filter((name) => !migrationsExpected.includes(name));
  const tableRows = await db.query(`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1::text[])
  `, [tablesExpected]);
  const foundTables = new Set(tableRows.rows.map((row) => row.tablename));
  const missingTables = tablesExpected.filter((name) => !foundTables.has(name));
  const rlsRows = await db.query(`
    SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relrowsecurity
  `);
  const rls = new Set(rlsRows.rows.map((row) => row.name));
  const rlsExpected = [...tablesExpected, 'migrations'];
  const missingRls = rlsExpected.filter((name) => !rls.has(name));
  const extension = await db.query(`SELECT 1 FROM pg_extension WHERE extname = 'uuid-ossp'`);
  const vectorExtension = await db.query(`
    SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'vector' AND n.nspname = 'extensions'
  `);

  const requiredColumns = {
    'user': ['id', 'first-name', 'lastName', 'email', 'password', 'createdAt', 'UserRole', 'status', 'lastActive'],
    'user-role': ['user-id', 'roleCode'],
    'roles': ['code', 'name', 'description'],
    'legal_case': ['id', 'user-id', 'title', 'description', 'category', 'suggestedCategory', 'jurisdiction', 'status', 'language', 'urgencyLevel', 'intakePromptVersion', 'createdAt', 'updateAt', 'archivedAt'],
    'legal_case_revision': ['id', 'legal-case-id', 'description', 'createdAt'],
    'legal_source': ['id', 'title', 'sourceType', 'domain', 'jurisdiction', 'language', 'version', 'officialUrl', 'inForce', 'publishedAt', 'effectiveFrom', 'repealedAt', 'createdAt', 'updateAt', 'verifiedAt', 'verifiedBy', 'verificationStatus'],
    'legal_source_chunk': ['id', 'source-id', 'reference', 'content', 'chunkIndex', 'language', 'createdAt', 'searchVector'],
    'legal_analysis': ['id', 'status', 'proprietaireId', 'legalCaseId', 'modele', 'version_prompt', 'version_corpus', 'debut_traitement', 'fin_traitement', 'resultat', 'sources', 'groundingStatus', 'disclaimer', 'idempotencyKey', 'missingInformation', 'createdAt', 'updatedAt'],
    'legal_action_step': ['id', 'legalAnalysisId', 'stepNumber', 'description', 'status', 'completedAt', 'createdAt'],
    'admin_audit_log': ['id', 'actorId', 'action', 'resourceType', 'resourceId', 'createdAt'],
    'legal_chunk_embeddings': [
      'id', 'chunk_id', 'embedding', 'embedding_model', 'model_revision',
      'embedding_dimension', 'normalization_method', 'preprocessing_version',
      'chunker_version', 'chunk_checksum', 'created_at', 'updated_at',
    ],
  };
  const missingColumns = [];
  for (const [table, columns] of Object.entries(requiredColumns)) {
    const rows = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND column_name = ANY($2::text[])
    `, [table, columns]);
    const found = new Set(rows.rows.map((row) => row.column_name));
    for (const column of columns) if (!found.has(column)) missingColumns.push(`${table}.${column}`);
  }
  const searchVector = await db.query(`
    SELECT data_type, is_generated FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'legal_source_chunk' AND column_name = 'searchVector'
  `);
  const generatedFullTextVerified = searchVector.rows[0]?.data_type === 'tsvector'
    && searchVector.rows[0]?.is_generated === 'ALWAYS';
  const indexes = await db.query(`
    SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY($1::text[])
  `, [[
    'IDX_legal_case_user_id', 'IDX_legal_case_status', 'IDX_legal_case_created_at',
    'IDX_legal_source_domain', 'IDX_legal_source_in_force', 'IDX_legal_source_created_at',
    'IDX_legal_source_chunk_source_id', 'IDX_legal_source_chunk_search',
    'idx_legal_chunk_embeddings_chunk_model',
    'uq_legal_chunk_embeddings_config', 'pk_legal_chunk_embeddings',
    'UQ_legal_analysis_owner_case_idempotency', 'IDX_legal_analysis_status',
    'IDX_legal_analysis_created_at', 'IDX_legal_action_step_analysis_id', 'IDX_legal_action_step_status',
    'IDX_user_status_created_at', 'IDX_admin_audit_log_actor_created', 'IDX_admin_audit_log_resource_created',
  ]]);
  const constraintNames = {
    p: [
      'PK_8c82d7f526340ab734260ea46be', 'PK_f6d54f95c31b73fb1bdd8e91d0c',
      'PK_b39c5954d4b75ec4c9f0e797ac2', 'PK_cace4a159ff9f2512dd42373760',
      'PK_3dcc7cb624fb9138a860e8ac492', 'PK_48b0b3e802db98d0a581ee5a11f',
      'PK_legal_source', 'PK_legal_source_chunk', 'PK_legal_analysis',
      'PK_legal_action_step', 'PK_admin_audit_log', 'pk_legal_chunk_embeddings',
    ],
    f: [
      'FK_06b01315b3ca783fe5db80b7d0b', 'FK_7952c8635632378509775e14bbf',
      'FK_445414f10409ba492f76a201340', 'FK_d9f15ef6e6f31e43f79d42f8836',
      'FK_legal_source_chunk_source_id', 'FK_legal_analysis_owner',
      'FK_legal_analysis_case', 'FK_legal_action_step_analysis',
      'FK_legal_analysis_owner_case',
      'fk_legal_chunk_embeddings_chunk',
    ],
    u: [
      'UQ_e12875dfb3b1d92d7d7c5377e22', 'UQ_legal_source_chunk_source_reference',
      'UQ_legal_action_step_number', 'UQ_legal_case_id_owner',
      'uq_legal_chunk_embeddings_config',
    ],
    c: [
      'CHK_legal_analysis_status', 'CHK_legal_analysis_grounding',
      'CHK_legal_action_step_status', 'CHK_user_admin_status',
      'chk_legal_chunk_embeddings_dimension', 'chk_legal_chunk_embeddings_normalization',
      'chk_legal_chunk_embeddings_checksum',
    ],
  };
  const constraints = {};
  for (const [type, names] of Object.entries(constraintNames)) {
    const rows = await db.query(`
      SELECT conname FROM pg_constraint
      WHERE connamespace = 'public'::regnamespace AND contype = $1 AND conname = ANY($2::text[])
    `, [type, names]);
    constraints[type] = rows.rowCount;
  }
  const triggers = await db.query(`
    SELECT count(*)::int AS count FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND NOT t.tgisinternal
  `);

  const errors = [];
  if (missingMigrations.length) errors.push(`missing migrations: ${missingMigrations.join(', ')}`);
  if (unexpectedMigrations.length) errors.push(`unexpected migrations: ${unexpectedMigrations.join(', ')}`);
  if (missingTables.length) errors.push(`missing tables: ${missingTables.join(', ')}`);
  if (missingRls.length) errors.push(`RLS disabled or missing: ${missingRls.join(', ')}`);
  if (missingColumns.length) errors.push(`missing columns: ${missingColumns.join(', ')}`);
  if (!extension.rowCount) errors.push('uuid-ossp extension missing');
  if (!vectorExtension.rowCount) errors.push('pgvector extension missing from extensions schema');
  if (!generatedFullTextVerified) errors.push('generated french tsvector column not verified');
  if (indexes.rowCount !== 19) errors.push(`expected 19 migration indexes; found ${indexes.rowCount}`);
  for (const [type, names] of Object.entries(constraintNames)) {
    if (constraints[type] !== names.length) errors.push(`expected ${names.length} constraints of type ${type}; found ${constraints[type]}`);
  }
  if (triggers.rows[0].count !== 0) errors.push(`expected no application triggers; found ${triggers.rows[0].count}`);

  return {
    migrationsApplied: applied.length,
    migrationsExpected: migrationsExpected.length,
    missingMigrations,
    unexpectedMigrations,
    tablesFound: tablesExpected.length - missingTables.length,
    tablesExpected: tablesExpected.length,
    missingTables,
    rlsTablesFound: rlsExpected.length - missingRls.length,
    rlsTablesExpected: rlsExpected.length,
    missingRls,
    requiredColumnsExpected: Object.values(requiredColumns).flat().length,
    missingColumns,
    uuidOsspInstalled: extension.rowCount === 1,
    pgvectorInstalledInExtensions: vectorExtension.rowCount === 1,
    generatedFullTextVerified,
    migrationIndexesFound: indexes.rowCount,
    migrationIndexesExpected: 19,
    primaryKeysFound: constraints.p,
    primaryKeysExpected: constraintNames.p.length,
    foreignKeysFound: constraints.f,
    foreignKeysExpected: constraintNames.f.length,
    uniqueConstraintsFound: constraints.u,
    uniqueConstraintsExpected: constraintNames.u.length,
    checkConstraintsFound: constraints.c,
    checkConstraintsExpected: constraintNames.c.length,
    applicationTriggersFound: triggers.rows[0].count,
    errors,
  };
}
