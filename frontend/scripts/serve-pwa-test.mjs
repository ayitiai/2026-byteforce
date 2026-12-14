import { spawn, spawnSync } from 'node:child_process'

// Builds and serves the app for e2e-pwa/ (service workers only run in a build):
// the same steps as `npm run build` (vite build, then the prerendered pages and
// app.html), served like Vercel serves them (scripts/serve-dist.mjs).
// The environment is passed explicitly, like scripts/run-e2e.mjs does: no
// backend, no Supabase, whatever the developer's .env says. The API host is a
// syntactically valid production URL that never resolves (.invalid, RFC 2606).
const port = Number(process.argv[2] ?? 4180)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('A valid TCP port is required.')

const env = {
  ...process.env,
  VITE_API_BASE_URL: 'https://api.juripredict.invalid',
  VITE_USE_MOCKS: 'false',
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_ANON_KEY: '',
}
const vite = 'node_modules/vite/bin/vite.js'

const build = spawnSync(process.execPath, [vite, 'build'], { env, stdio: 'inherit', windowsHide: true })
if (build.status !== 0) process.exit(build.status ?? 1)
const prerender = spawnSync(process.execPath, ['scripts/prerender.mjs'], { env, stdio: 'inherit', windowsHide: true })
if (prerender.status !== 0) process.exit(prerender.status ?? 1)

const server = spawn(process.execPath, ['scripts/serve-dist.mjs', String(port)], {
  env,
  stdio: 'inherit',
  windowsHide: true,
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
