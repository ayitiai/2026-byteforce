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

await client.connect();
const ext = await client.query('SELECT extname FROM pg_extension ORDER BY 1');
console.log('EXTENSIONS:', ext.rows.map((x) => x.extname).join(', '));
const v = await client.query('SELECT version()');
console.log('PG_VERSION:', v.rows[0].version.split(' ').slice(0, 2).join(' '));
await client.end();
console.log('DONE');
