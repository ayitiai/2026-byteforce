import { readFileSync } from 'fs';
import pg from 'pg';

const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
);

const client = new pg.Client({
  host: env.DB_HOST,
  port: Number(env.DB_PORT || 5432),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_DATABASE,
  ssl: { rejectUnauthorized: false },
});

function q(v) {
  return `'${v.replace(/'/g, "''")}'`;
}

await client.connect();

const tables = await client.query(
  "SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1, 2",
);
console.log('TABLES:', tables.rows.map((r) => `${r.table_schema}.${r.table_name}`).join(', ') || '(aucune)');

const schemas = await client.query("SELECT schema_name FROM information_schema.schemata WHERE schema_name NOT LIKE 'pg_%' AND schema_name <> 'information_schema' ORDER BY 1");
console.log('SCHEMAS:', schemas.rows.map((r) => r.schema_name).join(', '));

const enumTypes = await client.query("SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typtype='e' ORDER BY 1");
console.log('PG_ENUM_TYPES:', enumTypes.rows.map((r) => r.typname).join(', ') || '(none)');

for (const table of ['legal_case', 'legal_case_revision', 'user', 'user-role', 'roles']) {
  const cols = await client.query(
    `SELECT column_name, data_type, is_nullable, column_default, character_maximum_length
     FROM information_schema.columns
     WHERE table_schema='public' AND table_name=${q(table)}
     ORDER BY ordinal_position`,
  );
  if (cols.rows.length === 0) {
    console.log(`COLUMNS ${table}: (table absente)`);
    continue;
  }
  const count = await client.query(`SELECT count(*)::int AS c FROM ${q(table).replace(/'/g, '"')}`);
  console.log(`COLUMNS ${table} (rows=${count.rows[0].c}):`);
  for (const c of cols.rows) {
    console.log(`  - ${c.column_name} | ${c.data_type}${c.character_maximum_length ? `(${c.character_maximum_length})` : ''} | nullable=${c.is_nullable} | default=${c.column_default ?? '-'}`);
  }
  const fks = await client.query(
    `SELECT kcu.column_name, ccu.table_name AS ref_table, ccu.column_name AS ref_column, rc.delete_rule
     FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
     JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
     JOIN information_schema.referential_constraints rc ON rc.constraint_name = tc.constraint_name AND rc.table_schema = tc.table_schema
     WHERE tc.constraint_type='FOREIGN KEY' AND tc.table_schema='public' AND tc.table_name=${q(table)}`,
  );
  if (fks.rows.length > 0) {
    console.log(`  FKs: ${fks.rows.map((f) => `${f.column_name} -> ${f.ref_table}.${f.ref_column} (on_delete=${f.delete_rule})`).join('; ')}`);
  }
}

await client.end();
console.log('DONE');
