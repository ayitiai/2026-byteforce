import pg from 'pg';

const { Client } = pg;
const rawUrl = process.env.TEST_DATABASE_URL;
if (!rawUrl) throw new Error('TEST_DATABASE_URL is required; .env is intentionally not loaded.');
const url = new URL(rawUrl);
if (!['postgres:', 'postgresql:'].includes(url.protocol)
  || !['127.0.0.1', '::1'].includes(url.hostname.replace(/^\[|\]$/g, ''))
  || !/(?:^|_)test$/i.test(decodeURIComponent(url.pathname.slice(1)))) {
  throw new Error('Refusing RLS verification outside a loopback *_test PostgreSQL database.');
}

const client = new Client({ connectionString: rawUrl, ssl: false, connectionTimeoutMillis: 5000 });
await client.connect();
try {
  const identity = await client.query(`
    SELECT current_database() AS database, host(inet_server_addr()) AS address,
      shobj_description(oid, 'pg_database') AS marker
    FROM pg_database WHERE datname = current_database()
  `);
  if (identity.rows[0]?.address !== '127.0.0.1'
    || identity.rows[0]?.marker !== 'juripredict:isolated-test:v1') {
    throw new Error('The database is not the marked isolated loopback test target.');
  }

  const tables = [
    'user', 'user-role', 'roles', 'legal_case', 'legal_case_revision', 'migrations',
    'legal_source', 'legal_source_chunk', 'legal_analysis', 'legal_action_step', 'admin_audit_log',
  ];
  const rls = await client.query(`
    SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = ANY($1::text[]) AND c.relrowsecurity
  `, [tables]);
  const enabled = new Set(rls.rows.map((row) => row.relname));
  if (tables.some((table) => !enabled.has(table))) throw new Error('RLS is not enabled on every protected table.');
  const policies = await client.query(`
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = ANY($1::text[])
  `, [tables]);
  if (policies.rowCount) throw new Error(`Unexpected direct-client policies found: ${JSON.stringify(policies.rows)}`);

  const publicGrants = await client.query(`
    SELECT c.relname, a.privilege_type
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
    WHERE n.nspname = 'public' AND c.relname = ANY($1::text[]) AND a.grantee = 0
  `, [tables]);
  if (publicGrants.rowCount) throw new Error(`PUBLIC retains table privileges: ${JSON.stringify(publicGrants.rows)}`);

  for (const role of ['anon', 'authenticated']) {
    const grantCheck = await client.query(`
      SELECT c.relname, p.privilege
      FROM unnest($1::text[]) AS t(name)
      CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) AS p(privilege)
      JOIN pg_class c ON c.relname = t.name
      JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
      WHERE has_table_privilege($2, c.oid, p.privilege)
    `, [tables, role]);
    if (grantCheck.rowCount) throw new Error(`${role} retains table privileges: ${JSON.stringify(grantCheck.rows)}`);

    await client.query(`SET ROLE ${role}`);
    const attempts = [
      ['SELECT', 'SELECT * FROM public."user" LIMIT 0'],
      ['INSERT', `INSERT INTO public."user" (id, email, password, "UserRole") VALUES (uuid_generate_v4(), 'rls-test@example.invalid', 'test-only', 'user')`],
      ['UPDATE', `UPDATE public."user" SET email = 'changed@example.invalid' WHERE false`],
      ['DELETE', 'DELETE FROM public."user" WHERE false'],
    ];
    for (const [operation, sql] of attempts) {
      let denied = false;
      try {
        await client.query(sql);
      } catch (error) {
        denied = error?.code === '42501';
        if (!denied) throw error;
      }
      if (!denied) throw new Error(`${role} unexpectedly succeeded at ${operation}.`);
    }
    await client.query('RESET ROLE');
    console.log(`${role}: SELECT/INSERT/UPDATE/DELETE denied; no table grants on ${tables.length} protected tables.`);
  }

  const runtime = await client.query(`
    SELECT current_user, r.rolsuper, r.rolbypassrls,
      pg_get_userbyid(c.relowner) AS owner,
      c.relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user) AS is_table_owner
    FROM pg_roles r CROSS JOIN pg_class c
    WHERE r.rolname = current_user AND c.oid = 'public."user"'::regclass
  `);
  console.log(`Runtime test connection: ${JSON.stringify(runtime.rows[0])}`);
  console.log('RLS direct-client checks passed on the isolated test database.');
} finally {
  await client.end();
}
