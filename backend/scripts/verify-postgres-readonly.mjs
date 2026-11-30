import 'dotenv/config';
import { readFileSync, accessSync, constants, statSync } from 'node:fs';
import { postgresConnectionOptions } from '../dist/database/postgres-connection.js';
import { AppDataSource } from '../dist/database/data-source.js';

const report = {
  checks: {},
  postgres: null,
  vector: null,
  privileges: null,
  migrationHistory: null,
};

function fail(message) {
  report.error = message;
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = 1;
  process.exit();
}

try {
  const fileEnv = readFileSync('.env', 'utf8');
  const tlsDisabledInFile = /^\s*NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0['"]?\s*$/m.test(fileEnv);
  report.checks.nodeTlsRejectUnauthorizedZeroInEnvFile = tlsDisabledInFile;
  report.checks.nodeTlsRejectUnauthorizedZeroInProcess = process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0';
  if (tlsDisabledInFile || process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    fail('Refusing database access while NODE_TLS_REJECT_UNAUTHORIZED=0 is set.');
    process.exit();
  }

  const caPath = process.env.DB_SSL_CA_PATH?.trim();
  if (!caPath) {
    fail('DB_SSL_CA_PATH is missing.');
    process.exit();
  }
  accessSync(caPath, constants.R_OK);
  const ca = readFileSync(caPath, 'utf8');
  report.checks.caExists = statSync(caPath).isFile();
  report.checks.caReadable = ca.length > 0;
  report.checks.caIsPem = ca.includes('-----BEGIN CERTIFICATE-----') && ca.includes('-----END CERTIFICATE-----');

  const options = postgresConnectionOptions();
  report.checks.typeormHelperLoadedCa = typeof options.ssl === 'object' && options.ssl.ca === ca;
  report.checks.typeormHelperRejectUnauthorized = typeof options.ssl === 'object' && options.ssl.rejectUnauthorized === true;
  report.checks.datasourceRejectUnauthorized = typeof AppDataSource.options.ssl === 'object' && AppDataSource.options.ssl.rejectUnauthorized === true;
  report.checks.datasourceLoadedCa = typeof AppDataSource.options.ssl === 'object' && AppDataSource.options.ssl.ca === ca;
  if (
    !report.checks.caExists || !report.checks.caReadable || !report.checks.caIsPem ||
    !report.checks.typeormHelperLoadedCa || !report.checks.typeormHelperRejectUnauthorized ||
    !report.checks.datasourceRejectUnauthorized || !report.checks.datasourceLoadedCa
  ) {
    fail('Certificate or strict TypeORM TLS configuration did not pass verification.');
    process.exit();
  }

  // PostgreSQL enforces read-only mode for every query in this verification session.
  await AppDataSource.initialize();
  const runner = AppDataSource.createQueryRunner();
  await runner.connect();
  await runner.query('BEGIN READ ONLY');
  const mode = await runner.query('SHOW transaction_read_only');
  report.checks.serverEnforcedReadOnly = mode[0]?.transaction_read_only === 'on';
  if (!report.checks.serverEnforcedReadOnly) {
    throw new Error('PostgreSQL did not confirm read-only session mode.');
  }

  const [server] = await runner.query('SELECT version() AS version, current_database() AS database_name, current_user AS role_name');
  report.postgres = server;

  const [vector] = await runner.query(`
    SELECT
      EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') AS installed,
      (SELECT extversion FROM pg_extension WHERE extname = 'vector') AS version,
      EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') AS available
  `);
  report.vector = vector;

  const [privileges] = await runner.query(`
    SELECT
      current_user AS role_name,
      has_database_privilege(current_user, current_database(), 'CONNECT') AS database_connect,
      has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
      has_database_privilege(current_user, current_database(), 'TEMP') AS database_temp,
      has_schema_privilege(current_user, 'public', 'USAGE') AS public_schema_usage,
      has_schema_privilege(current_user, 'public', 'CREATE') AS public_schema_create,
      (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') AS public_base_table_count,
      COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname = current_user), false) AS role_is_superuser,
      COALESCE((SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user), false) AS role_can_create_database,
      COALESCE((SELECT rolcreaterole FROM pg_roles WHERE rolname = current_user), false) AS role_can_create_roles,
      COALESCE((SELECT rolreplication FROM pg_roles WHERE rolname = current_user), false) AS role_can_replicate,
      COALESCE((SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user), false) AS role_bypasses_rls,
      COALESCE((SELECT bool_or(has_table_privilege(current_user, format('%I.%I', table_schema, table_name), 'SELECT')) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'), false) AS can_select_public_tables,
      COALESCE((SELECT bool_or(has_table_privilege(current_user, format('%I.%I', table_schema, table_name), 'INSERT')) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'), false) AS can_insert_public_tables,
      COALESCE((SELECT bool_or(has_table_privilege(current_user, format('%I.%I', table_schema, table_name), 'UPDATE')) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'), false) AS can_update_public_tables,
      COALESCE((SELECT bool_or(has_table_privilege(current_user, format('%I.%I', table_schema, table_name), 'DELETE')) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'), false) AS can_delete_public_tables
  `);
  report.privileges = privileges;

  const migrationTables = await runner.query(`
    SELECT table_schema, table_name
    FROM information_schema.tables
    WHERE table_name = 'migrations' AND table_type = 'BASE TABLE'
      AND table_schema = current_schema()
    ORDER BY table_schema
  `);
  report.migrationHistory = [];
  for (const table of migrationTables) {
    const columns = await runner.query(
      'SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2',
      [table.table_schema, table.table_name],
    );
    const columnNames = new Set(columns.map((column) => column.column_name));
    if (!columnNames.has('timestamp') || !columnNames.has('name')) {
      report.migrationHistory.push({ table_schema: table.table_schema, table_name: table.table_name, readable: true, entries: null });
      continue;
    }
    const quote = (identifier) => `"${identifier.replaceAll('"', '""')}"`;
    const rows = await runner.query(
      `SELECT ${quote('timestamp')}, ${quote('name')} FROM ${quote(table.table_schema)}.${quote(table.table_name)} ORDER BY ${quote('timestamp')}`,
    );
    report.migrationHistory.push({ table_schema: table.table_schema, table_name: table.table_name, readable: true, entries: rows });
  }
  if (migrationTables.length === 0) report.migrationHistory = { tableFound: false, entries: null };
  await runner.query('ROLLBACK');
  await runner.release();
} catch (error) {
  report.errorCode = typeof error?.code === 'string' ? error.code : 'UNAVAILABLE';
  report.errorType = error?.constructor?.name ?? 'Error';
  report.error = 'Read-only verification did not complete; connection details and error text are withheld.';
  process.exitCode = 1;
} finally {
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  console.log(JSON.stringify(report, null, 2));
}
