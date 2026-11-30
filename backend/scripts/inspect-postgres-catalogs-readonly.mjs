import 'dotenv/config';
import { readFileSync, readdirSync, accessSync, constants, statSync } from 'node:fs';
import { AppDataSource } from '../dist/database/data-source.js';
import { postgresConnectionOptions } from '../dist/database/postgres-connection.js';

const output = { checks: {}, identity: null, schemas: [], inventory: {}, roles: [], memberships: [], grants: {}, migrationRegistries: [], localMigrations: {} };
const localProjectId = readFileSync('../supabase/config.toml', 'utf8').match(/^project_id\s*=\s*"([^"]+)"/m)?.[1] ?? null;
const localTypeormMigrations = readdirSync('src/migrations')
  .filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))
  .sort();
const localSupabaseMigrations = (() => {
  try { return readdirSync('../supabase/migrations').filter((name) => name.endsWith('.sql')).sort(); }
  catch { return []; }
})();
output.localMigrations = {
  typeormFiles: localTypeormMigrations,
  typeormCount: localTypeormMigrations.length,
  typeormOwner: 'TypeORM via backend/src/database/data-source.ts; default schema/table unless configured otherwise',
  supabaseFiles: localSupabaseMigrations,
  supabaseCount: localSupabaseMigrations.length,
  repositorySupabaseProjectId: localProjectId,
};

function refFromUrl(raw, isDatabase = false) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const direct = url.hostname.match(/^(?:db\.)?([a-z0-9-]+)\.supabase\.co$/i);
    if (direct) return direct[1];
    if (isDatabase) {
      const username = decodeURIComponent(url.username);
      const pooler = username.match(/^postgres\.([a-z0-9-]+)$/i);
      if (pooler) return pooler[1];
    }
  } catch { /* Keep project identity unconfirmed when parsing fails. */ }
  return null;
}

function fail(message) {
  output.error = message;
  console.log(JSON.stringify(output));
  process.exit(1);
}

try {
  const envText = readFileSync('.env', 'utf8');
  output.checks.nodeTlsRejectUnauthorizedZeroInEnvFile = /^\s*NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0['"]?\s*$/m.test(envText);
  output.checks.nodeTlsRejectUnauthorizedZeroInProcess = process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0';
  if (output.checks.nodeTlsRejectUnauthorizedZeroInEnvFile || output.checks.nodeTlsRejectUnauthorizedZeroInProcess) {
    fail('Refusing catalog inspection while TLS certificate verification is disabled.');
  }
  const caPath = process.env.DB_SSL_CA_PATH?.trim();
  if (!caPath) fail('DB_SSL_CA_PATH is missing.');
  accessSync(caPath, constants.R_OK);
  const ca = readFileSync(caPath, 'utf8');
  output.checks.caExistsAndReadable = statSync(caPath).isFile() && ca.length > 0;
  const connectionOptions = postgresConnectionOptions();
  output.checks.typeormLoadsCa = typeof connectionOptions.ssl === 'object' && connectionOptions.ssl.ca === ca;
  output.checks.rejectUnauthorizedStrict = typeof connectionOptions.ssl === 'object' && connectionOptions.ssl.rejectUnauthorized === true;
  output.checks.datasourceLoadsCa = typeof AppDataSource.options.ssl === 'object' && AppDataSource.options.ssl.ca === ca;
  output.checks.datasourceRejectUnauthorizedStrict = typeof AppDataSource.options.ssl === 'object' && AppDataSource.options.ssl.rejectUnauthorized === true;
  if (!output.checks.caExistsAndReadable || !output.checks.typeormLoadsCa || !output.checks.rejectUnauthorizedStrict || !output.checks.datasourceLoadsCa || !output.checks.datasourceRejectUnauthorizedStrict) {
    fail('Certificate or strict TLS verification did not pass preflight.');
  }

  const databaseRef = refFromUrl(process.env.DATABASE_URL, true);
  const authRef = refFromUrl(process.env.SUPABASE_URL);
  output.identity = {
    configuredDatabaseProjectRef: databaseRef,
    configuredSupabaseUrlProjectRef: authRef,
    databaseAndAuthRefsMatch: Boolean(databaseRef && authRef && databaseRef === authRef),
    repositoryProjectId: localProjectId,
    matchesRepositoryProjectId: Boolean(databaseRef && localProjectId && databaseRef === localProjectId),
    remoteExpectedProjectRefRecordedInRepository: null,
    verdict: 'UNCONFIRMED: repository config identifies a deliberately local E2E project, but records no authorized hosted project reference',
  };

  await AppDataSource.initialize();
  const runner = AppDataSource.createQueryRunner();
  await runner.connect();
  await runner.query('BEGIN READ ONLY');
  const [readOnly] = await runner.query('SHOW transaction_read_only');
  output.checks.serverEnforcedReadOnly = readOnly?.transaction_read_only === 'on';
  if (!output.checks.serverEnforcedReadOnly) throw new Error('Read-only transaction was not confirmed.');

  const [identity] = await runner.query(`
    SELECT current_database() AS database_name, current_user AS current_user,
           session_user AS session_user, current_schema() AS current_schema, version() AS server_version
  `);
  output.identity.databaseName = identity.database_name;
  output.identity.currentUser = identity.current_user;
  output.identity.sessionUser = identity.session_user;
  output.identity.currentSchema = identity.current_schema;
  output.identity.serverVersion = identity.server_version;

  output.schemas = await runner.query(`
    SELECT n.nspname AS schema_name, pg_get_userbyid(n.nspowner) AS owner,
           has_schema_privilege(current_user, n.oid, 'USAGE') AS current_role_usage,
           has_schema_privilege(current_user, n.oid, 'CREATE') AS current_role_create
    FROM pg_namespace n
    WHERE n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
    ORDER BY n.nspname
  `);

  output.inventory.relations = await runner.query(`
    SELECT n.nspname AS schema_name, c.relname AS object_name,
      CASE c.relkind WHEN 'r' THEN 'table' WHEN 'p' THEN 'partitioned_table'
        WHEN 'v' THEN 'view' WHEN 'm' THEN 'materialized_view' WHEN 'S' THEN 'sequence'
        WHEN 'f' THEN 'foreign_table' END AS object_type,
      pg_get_userbyid(c.relowner) AS owner, c.relrowsecurity AS rls_enabled,
      c.relforcerowsecurity AS rls_forced
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
      AND c.relkind IN ('r','p','v','m','S','f')
    ORDER BY n.nspname, c.relkind, c.relname
  `);
  output.inventory.indexes = await runner.query(`
    SELECT schemaname AS schema_name, tablename AS table_name, indexname AS index_name
    FROM pg_indexes WHERE schemaname <> 'information_schema' AND schemaname NOT LIKE 'pg_%'
    ORDER BY schemaname, tablename, indexname
  `);
  output.inventory.functions = await runner.query(`
    SELECT n.nspname AS schema_name, count(*)::int AS function_count,
      count(*) FILTER (WHERE p.prosecdef)::int AS security_definer_count,
      COALESCE(array_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
        ORDER BY p.proname, pg_get_function_identity_arguments(p.oid)) FILTER (WHERE p.prosecdef), ARRAY[]::text[]) AS security_definer_functions
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
    GROUP BY n.nspname ORDER BY n.nspname
  `);
  output.inventory.triggers = await runner.query(`
    SELECT n.nspname AS schema_name, c.relname AS table_name, t.tgname AS trigger_name,
      t.tgenabled AS enabled_state, pg_get_userbyid(c.relowner) AS table_owner
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal AND n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
    ORDER BY n.nspname, c.relname, t.tgname
  `);
  output.inventory.types = await runner.query(`
    SELECT n.nspname AS schema_name, t.typname AS type_name,
      CASE t.typtype WHEN 'e' THEN 'enum' WHEN 'd' THEN 'domain' WHEN 'r' THEN 'range'
        WHEN 'p' THEN 'pseudo' WHEN 'c' THEN 'composite' ELSE t.typtype::text END AS type_kind,
      pg_get_userbyid(t.typowner) AS owner
    FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
      AND t.typname NOT LIKE '\\_%' ESCAPE '\\'
      AND (t.typtype IN ('e','d','r','p') OR (t.typtype = 'c' AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.reltype = t.oid)))
    ORDER BY n.nspname, t.typname
  `);
  output.inventory.extensions = await runner.query(`
    SELECT e.extname AS extension_name, e.extversion AS installed_version,
      n.nspname AS extension_schema, a.default_version AS available_default_version
    FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    LEFT JOIN pg_available_extensions a ON a.name = e.extname
    ORDER BY e.extname
  `);
  output.inventory.vector = await runner.query(`
    SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname='vector') AS installed,
      (SELECT extversion FROM pg_extension WHERE extname='vector') AS installed_version,
      (SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='vector') AS extension_schema,
      EXISTS(SELECT 1 FROM pg_available_extensions WHERE name='vector') AS available,
      EXISTS(SELECT 1 FROM pg_type t WHERE t.typname='vector') AS vector_type_exists,
      (SELECT n.nspname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE t.typname='vector' ORDER BY n.nspname LIMIT 1) AS vector_type_schema
  `);
  output.inventory.policies = await runner.query(`
    SELECT schemaname AS schema_name, tablename AS table_name, policyname AS policy_name,
      permissive, roles, cmd AS command, qual AS using_expression, with_check
    FROM pg_policies WHERE schemaname <> 'information_schema' AND schemaname NOT LIKE 'pg_%'
    ORDER BY schemaname, tablename, policyname
  `);
  output.roles = await runner.query(`
    SELECT rolname AS role_name, rolcanlogin AS can_login, rolsuper AS superuser,
      rolcreatedb AS create_database, rolcreaterole AS create_roles, rolbypassrls AS bypass_rls,
      rolinherit AS inherit, rolreplication AS replication
    FROM pg_roles ORDER BY rolname
  `);
  output.memberships = await runner.query(`
    SELECT granted.rolname AS granted_role, member.rolname AS member_role,
      grantor.rolname AS grantor_role, m.admin_option, m.inherit_option, m.set_option
    FROM pg_auth_members m JOIN pg_roles granted ON granted.oid=m.roleid
      JOIN pg_roles member ON member.oid=m.member JOIN pg_roles grantor ON grantor.oid=m.grantor
    ORDER BY granted.rolname, member.rolname
  `);
  output.grants.schema = await runner.query(`
    SELECT n.nspname AS schema_name, COALESCE(r.rolname, 'PUBLIC') AS grantee,
      a.privilege_type, a.is_grantable
    FROM pg_namespace n
    CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) a
    LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
    ORDER BY n.nspname, grantee, a.privilege_type
  `);
  output.grants.tables = await runner.query(`
    SELECT table_schema AS schema_name, grantee, privilege_type, count(*)::int AS object_count
    FROM information_schema.role_table_grants
    WHERE table_schema <> 'information_schema' AND table_schema NOT LIKE 'pg_%'
    GROUP BY table_schema, grantee, privilege_type ORDER BY table_schema, grantee, privilege_type
  `);
  output.grants.sequences = await runner.query(`
    SELECT n.nspname AS schema_name, c.relname AS sequence_name,
      COALESCE(r.rolname, 'PUBLIC') AS grantee, a.privilege_type, a.is_grantable
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('S', c.relowner))) a
    LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE c.relkind='S' AND n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%'
    ORDER BY n.nspname, c.relname, grantee, a.privilege_type
  `);

  const registryTables = await runner.query(`
    SELECT table_schema, table_name FROM information_schema.tables
    WHERE table_type='BASE TABLE' AND table_name IN ('migrations','typeorm_migrations','schema_migrations')
      AND table_schema <> 'information_schema' AND table_schema NOT LIKE 'pg_%'
    ORDER BY table_schema, table_name
  `);
  for (const table of registryTables) {
    const columns = await runner.query(
      'SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 ORDER BY ordinal_position',
      [table.table_schema, table.table_name],
    );
    const columnNames = new Set(columns.map((column) => column.column_name));
    const isSupabaseRegistry = table.table_schema === 'supabase_migrations' && table.table_name === 'schema_migrations';
    const rows = [];
    const versionColumn = isSupabaseRegistry ? 'version' : columnNames.has('timestamp') ? 'timestamp' : columnNames.has('version') ? 'version' : null;
    const nameColumn = columnNames.has('name') ? 'name' : null;
    if (versionColumn) {
      const q = (identifier) => `"${identifier.replaceAll('"', '""')}"`;
      const fields = [versionColumn, nameColumn].filter(Boolean).map(q).join(', ');
      rows.push(...await runner.query(`SELECT ${fields} FROM ${q(table.table_schema)}.${q(table.table_name)} ORDER BY ${q(versionColumn)}`));
    }
    output.migrationRegistries.push({ ...table, columns: [...columnNames], readableEntries: rows });
  }
  if (!registryTables.some((table) => table.table_schema === identity.current_schema && table.table_name === 'migrations')) {
    output.migrationRegistries.push({ table_schema: identity.current_schema, table_name: 'migrations', present: false, readableEntries: [] });
  }

  await runner.query('ROLLBACK');
  await runner.release();
} catch (error) {
  output.errorCode = typeof error?.code === 'string' ? error.code : 'UNAVAILABLE';
  output.errorType = error?.constructor?.name ?? 'Error';
  output.error = 'Catalog-only inspection did not complete; connection details and error text are withheld.';
  process.exitCode = 1;
} finally {
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  console.log(JSON.stringify(output));
}
